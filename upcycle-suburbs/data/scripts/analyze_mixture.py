"""Jacobs's mixture, per civic league: are shops and jobs near homes, and how far is the walk?

Jane Jacobs asked for a dense mixture of uses: people on the street at different hours for different reasons. This
measures the parts of that the public data can see, for every home in Norfolk:

  - the walk from home to the nearest cluster of shops (retail, food and drink jobs), along streets, not as the crow
    flies, so a cul-de-sac costs what it costs on foot;
  - the jobs, and the shop jobs, within a half-mile walk (about ten minutes);
  - how much the street network bends the walk (walk distance over straight-line distance);
  - jobs per resident, residents and jobs per acre, and the spread of building ages, per league.

Reads data/raw/ (fetch_norfolk.py, analyze_norfolk.py), writes data/output/norfolk_mixture.csv and
data/output/norfolk_mixture_eras.json.

    python3 data/scripts/analyze_mixture.py

Limits: LODES counts jobs covered by unemployment insurance plus federal civilian jobs, by the block of the
establishment, with noise added to protect employers; it leaves out uniformed military, which matters in Norfolk, and
the self-employed. Homes are placed at their census block's internal point and snapped to the nearest street node.
"""
import collections
import json
import warnings
import os

import numpy as np
import pandas as pd
from pyproj import Transformer
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.spatial import cKDTree
from shapely import STRtree
from shapely.geometry import Point, shape
from shapely.ops import transform

warnings.filterwarnings("ignore", category=DeprecationWarning)
HERE = os.path.dirname(__file__)
RAW = os.path.join(HERE, "../raw")
OUT = os.path.join(HERE, "../output")
TO_FT = Transformer.from_crs(4326, 2284, always_xy=True).transform
QUARTER, HALF = 1320.0, 2640.0
SHOP_MIN = 5            # a "shop cluster" is a block with at least this many retail + food and drink jobs
NOT_WALKABLE = {"1", "4"}  # limited-access highways and their ramps ("MISCELLANEOUS STREET")
ERAS = ["pre-1930", "1930–45", "1946–70", "1971+"]


def era(y):
    if pd.isna(y):
        return None
    return "pre-1930" if y < 1930 else "1930–45" if y < 1946 else "1946–70" if y < 1971 else "1971+"


def wmed(h, col):
    """Median over homes: the value at the home halfway down the list sorted by col."""
    o = h.sort_values(col)
    return float(o[col].to_numpy()[np.searchsorted(o.HU100.cumsum().to_numpy(), o.HU100.sum() / 2)])


def main():
    # Leagues and the point-in-league lookup (same as analyze_norfolk.py).
    leagues = [(f["properties"]["LEAGUE"].strip(), transform(TO_FT, shape(f["geometry"])).buffer(0))
               for f in json.load(open(os.path.join(RAW, "civic_leagues.geojson")))["features"]]
    names = [n for n, _ in leagues]
    tree = STRtree([g for _, g in leagues])

    def league_of(pt):
        for i in tree.query(pt, predicate="intersects"):
            return names[i]
        return None

    # Blocks: homes, people, land, jobs.
    b = pd.read_csv(os.path.join(RAW, "census_blocks_2020.csv"), dtype={"GEOID": str})
    xy = np.array([TO_FT(float(x), float(y)) for x, y in zip(b.INTPTLON, b.INTPTLAT)])
    b["x"], b["y"] = xy[:, 0], xy[:, 1]
    b["league"] = [league_of(Point(x, y)) for x, y in xy]
    w = pd.read_csv(os.path.join(RAW, "lodes_wac_2023.csv"), dtype={"w_geocode": str})
    w["shop"] = w.CNS07 + w.CNS18
    b = b.merge(w[["w_geocode", "C000", "shop"]].rename(columns={"w_geocode": "GEOID", "C000": "jobs"}),
                on="GEOID", how="left")
    b[["jobs", "shop"]] = b[["jobs", "shop"]].fillna(0)
    missing = set(w.w_geocode) - set(b.GEOID)
    if missing:
        raise SystemExit(f"{len(missing)} LODES blocks not among the 2020 census blocks")

    # Walk graph: street segments between rounded endpoints, highways and ramps left out.
    segs = []
    for f in json.load(open(os.path.join(RAW, "streets.geojson")))["features"]:
        if f.get("geometry") and f["properties"].get("CLASS") not in NOT_WALKABLE:
            segs.append(transform(TO_FT, shape(f["geometry"])))
    idx = {}
    rows, cols, lens = [], [], []
    deg = collections.Counter()

    def edge(a, z, length):
        for p in (a, z):
            idx.setdefault(p, len(idx))
        rows.extend([idx[a], idx[z]])
        cols.extend([idx[z], idx[a]])
        lens.extend([length, length])

    ends = []
    for g in segs:
        cs = list(g.coords)
        a, z = (round(cs[0][0]), round(cs[0][1])), (round(cs[-1][0]), round(cs[-1][1]))
        ends.append((a, z))
        if a != z:
            edge(a, z, g.length)
            deg[a] += 1
            deg[z] += 1
    # The city's file leaves some T-junctions unsplit: a street ends against the middle of another segment. Join
    # each such end to that segment's two ends, at its position along it, so the walk can turn there.
    stree = STRtree(segs)
    tees = 0
    for p, d in list(deg.items()):
        if d != 1:
            continue
        pt = Point(p)
        for i in stree.query(pt.buffer(3)):
            a, z = ends[i]
            if p in (a, z) or segs[i].distance(pt) >= 3:
                continue
            s = segs[i].project(pt)
            edge(p, a, s)
            edge(p, z, segs[i].length - s)
            tees += 1
    n = len(idx)
    G = coo_matrix((lens, (rows, cols)), shape=(n, n)).tocsr()
    nodes = np.array(list(idx.keys()), dtype=float)
    # Homes and jobs snap to the main network only; the few small islands left (a gated court, a base) would
    # otherwise read as having no shop at any distance.
    _, lab = connected_components(G, directed=False)
    main_ids = np.flatnonzero(lab == np.bincount(lab).argmax())
    kd = cKDTree(nodes[main_ids])
    snap, k = kd.query(b[["x", "y"]].to_numpy())
    b["snap"], b["node"] = snap, main_ids[k]

    # Nearest shop cluster: one multi-source search from every shop block's node. The looser and stricter
    # thresholds are there to show the result doesn't hang on where the line is drawn.
    dist = {}
    for t in sorted({1, SHOP_MIN, 20}):
        dist[t] = dijkstra(G, indices=np.unique(b[b.shop >= t].node.to_numpy()), min_only=True)
        b[f"walk_shop_{t}"] = dist[t][b.node.to_numpy()] + b.snap
    b["walk_shop"] = b[f"walk_shop_{SHOP_MIN}"]
    shops = b[b.shop >= SHOP_MIN]
    # The same walk from every parcel, for the map (parcel's representative point, snapped like the blocks).
    pw = pd.read_csv(os.path.join(RAW, "norfolk_parcels_joined.csv"), dtype={"gpin": str},
                     usecols=["gpin", "x", "y", "use", "league"])
    psnap, pk = kd.query(pw[["x", "y"]].to_numpy())
    pw["walk_shop_ft"] = (dist[SHOP_MIN][main_ids[pk]] + psnap).round()
    pw[["gpin", "use", "league", "walk_shop_ft"]].to_csv(os.path.join(RAW, "norfolk_parcel_walk.csv"), index=False)
    shops[["GEOID", "x", "y", "shop", "jobs"]].to_csv(os.path.join(RAW, "norfolk_shop_blocks.csv"), index=False)
    # Straight line to the nearest shop cluster, for how much the network bends the walk.
    b["line_shop"] = cKDTree(shops[["x", "y"]].to_numpy()).query(b[["x", "y"]].to_numpy())[0]

    # Jobs and shop jobs within a half-mile walk of each block with homes.
    jobs_at = np.bincount(b.node, weights=b.jobs, minlength=n)
    shop_at = np.bincount(b.node, weights=b.shop, minlength=n)
    home = b[b.HU100 > 0]
    src = np.unique(home.node.to_numpy())
    j_half, s_half = {}, {}
    for k in range(0, len(src), 400):
        chunk = src[k:k + 400]
        D = dijkstra(G, indices=chunk, limit=HALF)
        reach = D <= HALF
        for i, s in enumerate(chunk):
            j_half[s] = jobs_at[reach[i]].sum()
            s_half[s] = shop_at[reach[i]].sum()
    b["jobs_half"] = b.node.map(j_half).fillna(0)
    b["shop_half"] = b.node.map(s_half).fillna(0)

    # Households without a car (ACS 2019-2023 block groups), shared out to each block group's blocks by their 2020
    # housing units. Owner and renter households with no vehicle available.
    acs = pd.read_csv(os.path.join(RAW, "acs_b25044_bg.csv"))
    acs["bg"] = acs.GEO_ID.str[-12:]
    acs["nocar"] = acs.B25044_E003 + acs.B25044_E010
    b["bg"] = b.GEOID.str[:12]
    hu_bg = b.groupby("bg").HU100.transform("sum")
    share = (b.HU100 / hu_bg).where(hu_bg > 0, 0)
    b["households"] = share * b.bg.map(acs.set_index("bg").B25044_E001).fillna(0)
    b["nocar"] = share * b.bg.map(acs.set_index("bg").nocar).fillna(0)

    # Building ages per league (every parcel with a year built), for Jacobs's mix of old and new buildings.
    pj = pd.read_csv(os.path.join(RAW, "norfolk_parcels_joined.csv"), dtype={"gpin": str})
    pj = pj[pj.year_built.between(1700, 2026)]
    ages = pj.groupby("league").year_built.agg(age_q25=lambda s: s.quantile(.25), age_q75=lambda s: s.quantile(.75),
                                               buildings="size")
    ages["age_iqr"] = ages.age_q75 - ages.age_q25

    L = pd.read_csv(os.path.join(OUT, "norfolk_leagues.csv"))
    L["era"] = L.median_sf_year_built.map(era)
    out = []
    for name, g in b[b.league.notna()].groupby("league"):
        h = g[g.HU100 > 0]
        hu = h.HU100.sum()
        land = g.AREALAND.sum() / 4046.8564224
        pop = g.POP100.sum()
        wt = h.HU100

        def share(col, lim):
            return float((wt * (h[col] <= lim)).sum() / hu) if hu else None

        out.append({
            "league": name,
            "homes": int(hu), "residents": int(pop), "jobs": int(g.jobs.sum()), "shop_jobs": int(g.shop.sum()),
            "jobs_per_100_residents": round(100 * g.jobs.sum() / pop, 1) if pop else None,
            "residents_jobs_per_land_acre": round((pop + g.jobs.sum()) / land, 1) if land else None,
            "median_walk_to_shops_ft": round(wmed(h, "walk_shop")) if hu else None,
            "homes_within_quarter_mile_walk_of_shops": share("walk_shop", QUARTER),
            "homes_within_half_mile_walk_of_shops": share("walk_shop", HALF),
            "walk_over_line": round(float((wt * h.walk_shop).sum() / (wt * h.line_shop).sum()), 2)
            if (wt * h.line_shop).sum() > 0 else None,
            "median_jobs_within_half_mile_walk": round(wmed(h, "jobs_half")) if hu else None,
            "median_shop_jobs_within_half_mile_walk": round(wmed(h, "shop_half")) if hu else None,
            "share_without_a_car": round(float(h.nocar.sum() / h.households.sum()), 3) if h.households.sum() else None,
        })
    M = pd.DataFrame(out).merge(ages[["age_q25", "age_q75", "age_iqr", "buildings"]], left_on="league",
                                right_index=True, how="left")
    M = M.merge(L[["league", "era", "median_sf_year_built", "taxable_value_per_parcel_acre",
                   "intersections_per_sq_mi", "dead_end_share", "housing_units_2020", "taxable_value"]],
                on="league", how="left")
    M.to_csv(os.path.join(OUT, "norfolk_mixture.csv"), index=False)

    # Era roll-up over the same leagues as Study 1 (150+ homes, a median single-family year built), weighted by homes.
    ok = M[(M.housing_units_2020 >= 150) & (M.taxable_value > 0) & M.era.notna() & (M.league != "No Civic League")]
    hb = b[b.league.isin(ok.league) & (b.HU100 > 0)].merge(ok[["league", "era"]], on="league")
    eras = []
    for e in ERAS:
        h = hb[hb.era == e]
        x = ok[ok.era == e]
        hu = h.HU100.sum()
        eras.append({
            "era": e, "leagues": int(len(x)), "homes": int(hu),
            "median_walk_to_shops_ft": round(wmed(h, "walk_shop")),
            "within_quarter_mile": float((h.HU100 * (h.walk_shop <= QUARTER)).sum() / hu),
            "within_half_mile": float((h.HU100 * (h.walk_shop <= HALF)).sum() / hu),
            "walk_over_line": float((h.HU100 * h.walk_shop).sum() / (h.HU100 * h.line_shop).sum()),
            "median_jobs_half": wmed(h, "jobs_half"),
            "median_shop_half": wmed(h, "shop_half"),
            "jobs_per_100_residents": float(100 * x.jobs.sum() / x.residents.sum()),
            "median_age_iqr": float(x.age_iqr.median()),
            "households_without_a_car": round(float(h.nocar.sum())),
            "share_without_a_car": float(h.nocar.sum() / h.households.sum()),
            "carless_beyond_quarter_mile": float(h.nocar[h.walk_shop > QUARTER].sum() / h.nocar.sum()),
            "median_walk_by_threshold": {t: round(wmed(h, f"walk_shop_{t}")) for t in sorted({1, SHOP_MIN, 20})},
        })
    # The same comparison within rings of distance from downtown (straight line from the mean of the Downtown
    # Norfolk Civic League's blocks), so location alone can't make the difference.
    dt = b[b.league == "Downtown Norfolk Civic League"]
    hb["mi"] = np.hypot(hb.x - dt.x.mean(), hb.y - dt.y.mean()) / 5280
    bands = []
    for lo, hi in [(0, 2), (2, 3), (3, 4), (4, 5), (5, 6), (6, 9)]:
        row = {"band": f"{lo}–{hi} mi"}
        for e in ["pre-1930", "1946–70"]:
            h = hb[(hb.era == e) & (hb.mi >= lo) & (hb.mi < hi)]
            if h.HU100.sum() < 500:
                row[e] = None
                continue
            row[e] = {"homes": int(h.HU100.sum()), "median_walk_ft": round(wmed(h, "walk_shop")),
                      "within_quarter_mile": round(float((h.HU100 * (h.walk_shop <= QUARTER)).sum() / h.HU100.sum()), 3),
                      "median_jobs_half": wmed(h, "jobs_half")}
        bands.append(row)
    city = {
        "jobs": int(b.jobs.sum()), "shop_jobs": int(b.shop.sum()), "shop_blocks": int(len(shops)),
        "graph_nodes": n, "graph_edges": len(lens) // 2, "tees_joined": tees, "main_network_nodes": len(main_ids),
        "households": round(float(b.households.sum())), "households_without_a_car": round(float(b.nocar.sum())),
        "median_snap_ft": float(home.snap.median()), "homes_snapped_over_500ft": int(home[home.snap > 500].HU100.sum()),
    }
    with open(os.path.join(OUT, "norfolk_mixture_eras.json"), "w") as f:
        json.dump({"city": city, "eras": eras, "bands": bands}, f, indent=1, ensure_ascii=False)
    print(json.dumps(city, indent=1))
    print(pd.DataFrame(eras).round(2).to_string(index=False))
    for r in bands:
        print(r)


if __name__ == "__main__":
    main()
