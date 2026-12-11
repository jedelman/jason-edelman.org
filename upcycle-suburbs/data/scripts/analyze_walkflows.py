"""Where the walkers go: CTPP 2017-2021 home-tract-to-work-tract flows of workers in households (B303202, vehicles
available by means of transportation), laid on the walk graph.

For every pair of Norfolk tracts that share a border:
  - what runs along the border: an interstate (or the Midtown Tunnel's approach), a street posted 35 mph or more, a
    slower street, or no street at all (a railroad, water, back lots): whichever runs along half the border or more,
    within 100 ft, in that order;
  - how many walkable street links cross it;
  - the walk along streets from the first tract's homes to the second tract's jobs (each tract's home-weighted and
    job-weighted centers, snapped to the network).
Then, of the commuters who go from a tract to the one next door, how many walk, by what's on the border, within bands
of that walk's length; with intervals from resampling the pairs. Barracks residents aren't in this universe.

Reads data/raw/ (fetch_behavior.py ctpp); writes data/output/norfolk_walkflows.json and study-3/walkflows.json.

    python3 data/scripts/analyze_walkflows.py
"""
import json
import os

import numpy as np
import pandas as pd
from pyproj import Transformer
from scipy.sparse import triu
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
from shapely import STRtree, points
from shapely.geometry import shape
from shapely.ops import transform

from analyze_topology import FAST, OUT, PROJ, STUDY, speed
from walkgraph import RAW, TO_FT, walk_graph

NEAR = 100          # ft: a border point this close to a road runs along it
MI = 5280
BANDS = [(0, 0.75), (0.75, 1.5), (1.5, 99)]   # walk from homes to jobs, miles
KINDS = ("local street", "no street", "fast street", "interstate")


def main():
    G, nodes, main_ids, segs, props, info = walk_graph()
    mph = np.array([speed(p) for p in props])
    fast = STRtree([g for g, s in zip(segs, mph) if s >= FAST])
    slow = STRtree([g for g, s in zip(segs, mph) if not s >= FAST])
    hwy = STRtree([transform(TO_FT, shape(f["geometry"])) for f in    # class 1: the interstates and the tunnel
                   json.load(open(os.path.join(RAW, "streets.geojson")))["features"]
                   if f.get("geometry") and f["properties"].get("CLASS") == "1"])

    tracts = {f["properties"]["GEOID"]: transform(TO_FT, shape(f["geometry"])).buffer(0)
              for f in json.load(open(os.path.join(RAW, "census_tracts.geojson")))["features"]
              if int(f["properties"]["AREALAND"]) > 0}
    tids = list(tracts)
    ttree = STRtree([tracts[t] for t in tids])

    # Each tract's center of homes and center of jobs, snapped to the main network.
    B = pd.read_csv(os.path.join(RAW, "census_blocks_2020.csv"), dtype={"GEOID": str})
    B["x"], B["y"] = PROJ.transform(B.INTPTLON.to_numpy(float), B.INTPTLAT.to_numpy(float))
    B["tract"] = B.GEOID.str[:11]
    W = pd.read_csv(os.path.join(RAW, "lodes_wac_2023.csv"), dtype={"w_geocode": str})[["w_geocode", "C000"]]
    B = B.merge(W, left_on="GEOID", right_on="w_geocode", how="left").fillna({"C000": 0})
    kd = cKDTree(nodes[main_ids])

    def centers(weight):
        c = {}
        for t, d in B[B[weight] > 0].groupby("tract"):
            x, y = np.average(d.x, weights=d[weight]), np.average(d.y, weights=d[weight])
            c[t] = int(main_ids[kd.query([x, y])[1]])
        return c
    home, job = centers("HU100"), centers("C000")
    src = sorted(set(home.values()))
    dist = dijkstra(G, indices=src, directed=False)
    row = {s: i for i, s in enumerate(src)}

    # Walkable links that cross from one tract to another.
    node_tract = np.full(len(nodes), None, object)
    a, b = ttree.query(points(nodes[:, 0], nodes[:, 1]), predicate="within")
    node_tract[a] = [tids[j] for j in b]
    U = triu(G, k=1).tocoo()
    cross = pd.Series([tuple(sorted((node_tract[i], node_tract[j]))) for i, j in zip(U.row, U.col)
                       if node_tract[i] and node_tract[j] and node_tract[i] != node_tract[j]]).value_counts()

    # Borders and what runs along them.
    back = Transformer.from_crs(2284, 4326, always_xy=True).transform
    pairs = []
    for i, t1 in enumerate(tids):
        for j in ttree.query(tracts[t1], predicate="intersects"):
            t2 = tids[j]
            if t2 <= t1:
                continue
            border = tracts[t1].boundary.intersection(tracts[t2].buffer(15))
            if border.length < 300:
                continue
            pts = [border.interpolate(d) for d in np.arange(0, border.length, 50)]
            near = lambda tree: float(np.mean([len(tree.query(p.buffer(NEAR), predicate="intersects")) > 0
                                               for p in pts]))
            h, f_, s_ = near(hwy), near(fast), near(slow)
            kind = ("interstate" if h >= 0.5 else "fast street" if f_ >= 0.5 else "local street" if s_ >= 0.5
                    else "no street")
            pairs.append({"a": t1, "b": t2, "border_ft": border.length, "hwy_share": h, "fast_share": f_,
                          "kind": kind, "crossings": int(cross.get((t1, t2), 0)),
                          "geom": transform(back, border.simplify(80))})

    # Flows next door, both directions.
    V = pd.read_csv(os.path.join(RAW, "ctpp_b303202_tract.csv"), dtype={"home_tract": str, "work_tract": str})
    e = lambda k: V[f"b303202_e{k}"]
    V["commuters"] = e(1) - e(11)
    V["walk"] = e(9)
    V["commuters_car"] = sum(e(t) - e(t + 10) for t in (23, 34, 45, 56))
    V["walk_car"] = sum(e(t) for t in (31, 42, 53, 64))
    flow = V.set_index(["home_tract", "work_tract"])[["commuters", "walk", "commuters_car", "walk_car"]]
    rows = []
    for p in pairs:
        for h_, w_ in ((p["a"], p["b"]), (p["b"], p["a"])):
            if h_ not in home or w_ not in job:
                continue
            f = flow.loc[(h_, w_)] if (h_, w_) in flow.index else pd.Series(0, index=flow.columns)
            walk_mi = dist[row[home[h_]], job[w_]] / MI
            rows.append({"home": h_, "work": w_, "kind": p["kind"], "crossings": p["crossings"],
                         "crossings_per_mi": p["crossings"] / (p["border_ft"] / MI), "walk_mi": walk_mi,
                         **{k: int(f[k]) for k in flow.columns}})
    R = pd.DataFrame(rows)
    R = R[np.isfinite(R.walk_mi)]

    # All walkers from households: where they work.
    nf = V.work_tract.str.startswith("51710")
    same = V.home_tract == V.work_tract
    nextdoor = V.set_index(["home_tract", "work_tract"]).index.isin(list(zip(R.home, R.work)))
    where = {k: {"walk": int(V.walk[m].sum()), "walk_car": int(V.walk_car[m].sum())} for k, m in
             (("same tract", same), ("next door", nextdoor & ~same), ("farther in Norfolk", nf & ~same & ~nextdoor),
              ("another city", ~nf))}

    rng = np.random.default_rng(2026)

    def share(d, num="walk", den="commuters"):
        return float(d[num].sum() / d[den].sum()) if d[den].sum() else None

    def interval(d, num="walk", den="commuters", n=2000):
        if len(d) < 5:
            return None
        idx = rng.integers(0, len(d), (n, len(d)))
        s = d[num].to_numpy()[idx].sum(1) / np.maximum(d[den].to_numpy()[idx].sum(1), 1)
        return [float(np.percentile(s, 5)), float(np.percentile(s, 95))]

    by_kind = []
    for kind in KINDS:
        d = R[R.kind == kind]
        top = d.sort_values("walk").iloc[-1] if len(d) else None
        out = {"kind": kind, "pairs": int(len(d)), "commuters": int(d.commuters.sum()), "walk": int(d.walk.sum()),
               "walk_share": share(d), "interval": interval(d), "walk_car": int(d.walk_car.sum()),
               "choice_walk": share(d, "walk_car", "commuters_car"),
               "median_walk_mi": float(d.walk_mi.median()) if len(d) else None,
               "crossings_per_mi": float(d.crossings_per_mi.median()) if len(d) else None,
               "without_biggest": share(d.drop(top.name)) if len(d) > 1 else None,
               "biggest": {"home": top.home, "work": top.work, "walk": int(top.walk)} if len(d) else None, "bands": []}
        for lo, hi in BANDS:
            db = d[(d.walk_mi >= lo) & (d.walk_mi < hi)]
            out["bands"].append({"lo": lo, "hi": hi, "pairs": int(len(db)), "commuters": int(db.commuters.sum()),
                                 "walk": int(db.walk.sum()), "walk_share": share(db), "interval": interval(db)})
        by_kind.append(out)
    # The difference, local street minus fast street, resampled within each kind.
    dn, dfst = R[R.kind == "local street"], R[R.kind == "fast street"]
    diffs = []
    for _ in range(2000):
        a_ = dn.iloc[rng.integers(0, len(dn), len(dn))]
        b_ = dfst.iloc[rng.integers(0, len(dfst), len(dfst))]
        diffs.append(a_.walk.sum() / a_.commuters.sum() - b_.walk.sum() / b_.commuters.sum())
    # The band that holds most pairs, with and without the tracts beside the universities, and without each kind's
    # biggest pair: does the gap between local and fast borders survive?
    R.to_csv(os.path.join(OUT, "norfolk_walkflows_pairs.csv"), index=False)
    uni = {"51710002600", "51710002500", "51710002300", "51710002400", "51710003300"}
    mid = R[(R.walk_mi >= BANDS[1][0]) & (R.walk_mi < BANDS[1][1])]
    band_check = {}
    for label, d in (("all", mid), ("without_universities", mid[~(mid.home.isin(uni) | mid.work.isin(uni))])):
        band_check[label] = {}
        for kind in KINDS:
            dk = d[d.kind == kind]
            top = dk.sort_values("walk").iloc[-1] if len(dk) else None
            band_check[label][kind] = {"pairs": int(len(dk)), "commuters": int(dk.commuters.sum()),
                                       "walk": int(dk.walk.sum()), "walk_share": share(dk),
                                       "interval": interval(dk),
                                       "without_biggest": share(dk.drop(top.name)) if len(dk) > 1 else None}
    # The busiest routes next door, one direction each, with their margins.
    moe = V.set_index(["home_tract", "work_tract"]).b303202_m9
    top_cells = [{"home": r.home, "work": r.work, "kind": r.kind, "commuters": int(r.commuters), "walk": int(r.walk),
                  "moe": int(moe.get((r.home, r.work), 0))} for r in R.sort_values("walk").tail(6).itertuples()][::-1]
    # All workers (B302103), barracks included: the naval station's tract walks to work on base.
    A = pd.read_csv(os.path.join(RAW, "ctpp_b302103_tract.csv"), dtype={"home_tract": str, "work_tract": str})
    navy = "51710000902"
    all_workers = {"walk": int(A.b302103_e14.sum()),
                   "walk_naval_tract": int(A.b302103_e14[(A.home_tract == navy) & (A.work_tract == navy)].sum())}
    summary = {"universe": "workers 16 and over in households, CTPP 2017-2021 (B303202)", "all_workers": all_workers,
               "band_check": band_check, "top_cells": top_cells,
               "walkers": int(V.walk.sum()), "walk_car": int(V.walk_car.sum()), "where": where,
               "pairs": len(pairs), "by_kind": by_kind,
               "diff_local_minus_fast": [float(np.percentile(diffs, 5)), float(np.median(diffs)),
                                           float(np.percentile(diffs, 95))],
               "near_ft": NEAR, "fast_mph": FAST, "bands_mi": BANDS}
    with open(os.path.join(OUT, "norfolk_walkflows.json"), "w") as f:
        json.dump(summary, f, indent=1)

    # Page data: each border, what's on it, and who walks across it (both directions).
    across = R.assign(key=[tuple(sorted(k)) for k in zip(R.home, R.work)]).groupby("key")[["walk", "commuters"]].sum()
    borders = []
    for p in pairs:
        k = (p["a"], p["b"])
        w = across.loc[[k]].iloc[0] if k in across.index else {"walk": 0, "commuters": 0}
        geoms = getattr(p["geom"], "geoms", [p["geom"]])
        borders.append({"a": p["a"], "b": p["b"], "kind": p["kind"], "crossings": p["crossings"],
                        "walk": int(w["walk"]), "commuters": int(w["commuters"]),
                        "xy": [[[round(x, 5), round(y, 5)] for x, y in g.coords] for g in geoms
                               if g.geom_type == "LineString"]})
    with open(os.path.join(STUDY, "walkflows.json"), "w") as f:
        json.dump({"summary": summary, "borders": borders}, f, separators=(",", ":"))
    print(json.dumps({k: summary[k] for k in ("walkers", "walk_car", "where", "pairs", "diff_local_minus_fast")},
                     indent=1))
    for k in by_kind:
        print(k["kind"], k["pairs"], k["commuters"], k["walk"], k["walk_share"], k["interval"], k["choice_walk"],
              k["median_walk_mi"], k["crossings_per_mi"], k["without_biggest"], k["biggest"])
        for bd in k["bands"]:
            print("   ", bd)


if __name__ == "__main__":
    main()
