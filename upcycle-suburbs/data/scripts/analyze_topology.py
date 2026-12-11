"""Two topologies of Norfolk: the street network as built (physical) and what people do on it (behavioral).

Physical, from the walk graph:
  - funnel: each street segment's walk-scale betweenness, the number of pairs of junctions within a ten-minute walk
    of each other (840 m) whose shortest walk runs along it. Where the network sends people on foot.
  - reach, per home: parcels reachable in ten minutes along streets / parcels within the same straight-line radius
    (analyze_network.py), summed to tracts weighted by homes.
Behavioral:
  - walking to work by choice: ACS 2019-2023 B08141, workers in households who walk to work although their
    household has a vehicle, per tract (and all walking, biking, no-vehicle households).
  - commutes within a walk: LODES 8 2023 primary jobs (JT01) by home and work block; the share of each tract's
    residents whose job is within a 20-minute walk (1,680 m) along streets, block to block.
  - where walkers are hit: crashes 2016-2025 that injured or killed a pedestrian, on the nearest segment within 100
    ft. A trace of where people walk, multiplied by how dangerous it is there.
  - short trips by shared scooter and e-bike (Lime): trips of a mile or less, October 2019 through November 2026, by
    start tract, per resident. Not walking, but trips of walking length, by choice, counted in millions rather than sampled.

Reads data/raw/ and data/output/norfolk_leagues.csv; writes data/output/norfolk_topology_tracts.csv,
data/output/norfolk_topology.json and study-3/topology.json.

    python3 data/scripts/analyze_topology.py
"""
import collections
import json
import os

import igraph as ig
import numpy as np
import pandas as pd
from pyproj import Transformer
from scipy.sparse import triu
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
from shapely import STRtree, points
from shapely.geometry import shape
from shapely.ops import transform

from analyze_network import era, parcels_at_nodes, reach
from walkgraph import RAW, TO_FT, walk_graph

HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, "../output")
STUDY = os.path.join(HERE, "../../study-3")
PROJ = Transformer.from_crs(4326, 2284, always_xy=True)
M = 3.28084
TEN = 10 * 60 * 1.4 * M             # ten minutes on foot, feet
TWENTY = 2 * TEN
FAST = 35                            # posted mph at or above which a street counts as fast


def speed(p):
    for k in ("SPEEDLIMIT", "CAD_SPEEDLIMIT"):
        try:
            v = float(p.get(k) or 0)
        except (TypeError, ValueError):
            v = 0
        if v > 0:
            return v
    return np.nan


def pooled(df, num, den):
    return float(df[num].sum() / df[den].sum()) if df[den].sum() else np.nan


def main():
    G, nodes, main_ids, segs, props, info = walk_graph()
    n = G.shape[0]
    on_main = np.zeros(n, bool)
    on_main[main_ids] = True
    kd = cKDTree(nodes[main_ids])

    # ---- Physical: walk-scale betweenness per segment (igraph, shortest paths no longer than ten minutes).
    U = triu(G).tocoo()
    g = ig.Graph(n=n, edges=list(zip(U.row.tolist(), U.col.tolist())), edge_attrs={"w": np.maximum(U.data, 0.01).tolist()})  # a few joins have length 0
    eb = np.array(g.edge_betweenness(directed=False, cutoff=TEN, weights="w"))
    nid = {(int(x), int(y)): i for i, (x, y) in enumerate(nodes)}
    key = lambda c: (round(c[0]), round(c[1]))
    seg_eb = np.full(len(segs), np.nan)
    for i, s in enumerate(segs):
        a, z = nid.get(key(s.coords[0])), nid.get(key(s.coords[-1]))
        if a is None or z is None or a == z or not on_main[a]:
            continue
        seg_eb[i] = eb[g.get_eid(a, z)]
    seg_len = np.array([s.length for s in segs])
    seg_mph = np.array([speed(p) for p in props])
    ok = np.isfinite(seg_eb)
    # Deciles by length: the top tenth of the network's length carries the most walks.
    order = np.argsort(-np.where(ok, seg_eb, -1))
    cum = np.cumsum(seg_len[order] * ok[order]) / seg_len[ok].sum()
    decile = np.full(len(segs), -1)
    decile[order] = np.minimum((cum * 10).astype(int), 9)
    decile[~ok] = -1

    # ---- Geography: tracts, leagues, eras.
    tracts = [(f["properties"]["GEOID"], transform(TO_FT, shape(f["geometry"])).buffer(0))
              for f in json.load(open(os.path.join(RAW, "census_tracts.geojson")))["features"]
              if int(f["properties"]["AREALAND"]) > 0]      # leaves out the water-only tract in the bay
    tids = [t for t, _ in tracts]
    ttree = STRtree([geom for _, geom in tracts])
    leagues = [(f["properties"]["LEAGUE"].strip(), transform(TO_FT, shape(f["geometry"])).buffer(0))
               for f in json.load(open(os.path.join(RAW, "civic_leagues.geojson")))["features"]]
    lnames = [x for x, _ in leagues]
    ltree = STRtree([geom for _, geom in leagues])
    L = pd.read_csv(os.path.join(OUT, "norfolk_leagues.csv"))
    league_era = dict(zip(L.league, L.median_sf_year_built.map(era)))

    mids = points([s.interpolate(0.5, normalized=True).coords[0] for s in segs])
    seg_tract = np.full(len(segs), None, object)
    a, b_ = ttree.query(mids, predicate="intersects")
    seg_tract[a] = [tids[j] for j in b_]

    # ---- Homes: blocks, their tract, league, era and reach.
    B = pd.read_csv(os.path.join(RAW, "census_blocks_2020.csv"), dtype={"GEOID": str})
    B["tract"] = B.GEOID.str[:11]
    bx, by = PROJ.transform(B.INTPTLON.to_numpy(float), B.INTPTLAT.to_numpy(float))
    B["x"], B["y"] = bx, by
    snap, k = kd.query(np.column_stack([bx, by]))
    B["node"], B["snap"] = main_ids[k], snap
    li = ltree.query(points(bx, by), predicate="intersects")
    B["league"] = None
    B.iloc[li[0], B.columns.get_loc("league")] = [lnames[j] for j in li[1]]
    homes = B[B.HU100 > 0].copy()
    parcels_at = parcels_at_nodes(nodes, main_ids, kd)
    homes["reach"] = homes.node.map(reach(G, nodes, parcels_at, np.unique(homes.node.to_numpy())))

    # ---- Behavioral 1: walking to work, by vehicles available (ACS B08141) and bicycle (B08301).
    A = pd.read_csv(os.path.join(RAW, "acs_b08141_tract.csv"))
    A["tract"] = A.GEO_ID.str[-11:]
    E = lambda i: A[f"B08141_E{i:03d}"]
    Mo = lambda i: A[f"B08141_M{i:03d}"]
    have = lambda base: E(base + 2) + E(base + 3) + E(base + 4)       # 1, 2, 3+ vehicles
    acs = pd.DataFrame({
        "tract": A.tract, "workers": E(1), "commuters": E(1) - E(31),
        "commuters_car": E(3) + E(4) + E(5) - have(31), "walk": E(21), "walk_car": have(21),
        "walk_car_moe": np.sqrt(Mo(23) ** 2 + Mo(24) ** 2 + Mo(25) ** 2), "walk_nocar": E(22),
        "workers_nocar": E(2), "transit": E(16)})
    C = pd.read_csv(os.path.join(RAW, "acs_b08301_tract.csv"))
    C["tract"] = C.GEO_ID.str[-11:]
    acs = acs.merge(pd.DataFrame({"tract": C.tract, "bike": C.B08301_E018}), on="tract", how="left")

    # ---- Behavioral 2: commutes within a walk (LODES OD, primary jobs).
    OD = pd.read_csv(os.path.join(RAW, "lodes_od_2023.csv"), dtype={"w_geocode": str, "h_geocode": str})
    XY = pd.read_csv(os.path.join(RAW, "lodes_blocks.csv"), dtype={"block": str})
    px, py = PROJ.transform(XY.lon.to_numpy(float), XY.lat.to_numpy(float))
    xy = dict(zip(XY.block, zip(px, py)))
    res = OD[OD.h_geocode.str.startswith("51710")].copy()
    res["hx"], res["hy"] = zip(*res.h_geocode.map(xy))
    has_w = res.w_geocode.isin(xy)
    res["wx"] = res.w_geocode.map(lambda b: xy.get(b, (np.nan, np.nan))[0])
    res["wy"] = res.w_geocode.map(lambda b: xy.get(b, (np.nan, np.nan))[1])
    res["crow_ft"] = np.hypot(res.hx - res.wx, res.hy - res.wy)
    inn = res.w_geocode.str.startswith("51710")
    hs, hk = kd.query(res[["hx", "hy"]].to_numpy())
    res["hnode"], res["hsnap"] = main_ids[hk], hs
    res["walk_ft"] = np.nan
    w_in = res[inn]
    ws, wk = kd.query(w_in[["wx", "wy"]].to_numpy())
    res.loc[inn, "wnode"], res.loc[inn, "wsnap"] = main_ids[wk], ws
    src = np.unique(res.loc[inn, "hnode"].to_numpy())
    pos = {s: i for i, s in enumerate(src)}
    dist = {}
    for c0 in range(0, len(src), 400):
        chunk = src[c0:c0 + 400]
        D = dijkstra(G, indices=chunk, limit=TWENTY)
        for s, row in zip(chunk, D):
            dist[s] = row
    sub = res[inn]
    net = np.array([dist[h][int(w)] for h, w in zip(sub.hnode, sub.wnode)])
    res.loc[inn, "walk_ft"] = net + sub.hsnap.to_numpy() + sub.wsnap.to_numpy()
    res["tract"] = res.h_geocode.str[:11]
    res["in10"] = res.walk_ft <= TEN
    res["in20"] = res.walk_ft <= TWENTY
    res["out_near"] = ~inn & (res.crow_ft <= TWENTY)       # jobs just over the city line: can't be routed here
    jobs = res.groupby("tract").apply(lambda d: pd.Series({
        "res_jobs": d.jobs.sum(), "jobs_in10": d.jobs[d.in10].sum(), "jobs_in20": d.jobs[d.in20].sum(),
        "jobs_out_near": d.jobs[d.out_near].sum(),
        "median_crow_mi": float(np.repeat(d.crow_ft.fillna(1e9).to_numpy(), d.jobs.to_numpy()).__array__()[
            np.repeat(d.crow_ft.fillna(1e9).to_numpy(), d.jobs.to_numpy()).argsort()][d.jobs.sum() // 2] / 5280)
    }), include_groups=False).reset_index()

    # ---- Behavioral 3: pedestrian crashes on segments.
    K = pd.read_csv(os.path.join(RAW, "crashes.csv")).dropna(subset=["latitude", "longitude"])
    K["dt"] = pd.to_datetime(K.datetime, errors="coerce")
    K = K[(K.dt.dt.year >= 2016) & (K.dt.dt.year <= 2025)]
    K = K[(K.number_of_pedestrians_injured.fillna(0) + K.number_of_pedestrian_fatalities.fillna(0)) > 0]
    kx, ky = PROJ.transform(K.longitude.to_numpy(float), K.latitude.to_numpy(float))
    stree = STRtree(segs)
    near = stree.query_nearest(points(kx, ky), max_distance=100, all_matches=False)
    seg_crash = np.bincount(near[1], minlength=len(segs))
    seg_dead = np.bincount(near[1], weights=K.number_of_pedestrian_fatalities.fillna(0).to_numpy()[near[0]],
                           minlength=len(segs))
    crashes_total = len(K)

    # ---- Per tract.
    T = homes.groupby("tract").apply(lambda d: pd.Series({
        "homes": d.HU100.sum(), "pop": d.POP100.sum(),
        "reach": float(np.average(d.reach.fillna(d.reach.median()), weights=d.HU100)),
        "league": d.groupby("league").HU100.sum().idxmax() if d.league.notna().any() else None,
    }), include_groups=False).reset_index()
    T["era"] = T.league.map(league_era)
    S = pd.DataFrame({"tract": seg_tract, "len": seg_len, "eb": seg_eb, "dec": decile, "mph": seg_mph,
                      "crash": seg_crash, "dead": seg_dead})
    S = S[S.tract.notna() & np.isfinite(S.eb)]
    top = S[S.dec == 0]
    funnel = top.groupby("tract").apply(lambda d: pd.Series({
        "funnel_ft": d.len.sum(), "funnel_fast_share": d.len[d.mph >= FAST].sum() / d.len.sum()}),
        include_groups=False).reset_index()
    T = T.merge(acs, on="tract", how="left").merge(jobs, on="tract", how="left").merge(funnel, on="tract", how="left")
    T["choice_walk"] = T.walk_car / T.commuters_car
    T["walk_share"] = T.walk / T.commuters
    T["bike_share"] = T.bike / T.commuters
    T["nocar_share"] = T.workers_nocar / T.workers
    T["in20_share"] = T.jobs_in20 / T.res_jobs
    T["in10_share"] = T.jobs_in10 / T.res_jobs
    T["jobs_crow20"] = T.tract.map(res[inn & (res.crow_ft <= TWENTY)].groupby("tract").jobs.sum()).fillna(0)
    T["kept"] = T.jobs_in20 / T.jobs_crow20.where(T.jobs_crow20 > 0)
    # Shared scooters and e-bikes: trips of a mile or less, by the tract they start in.
    LM = pd.read_csv(os.path.join(RAW, "lime_od.csv"), dtype={"start_tract": str, "end_tract": str})
    T["lime_1mi"] = T.tract.map(LM.groupby("start_tract").trips_1mi.sum()).fillna(0)
    # Per resident, counting everyone the census counted in the tract, barracks and dorms included: the tract that
    # holds the naval station has 921 homes and 14,006 residents.
    T["residents"] = T.tract.map(B.groupby("tract").POP100.sum())
    T["lime_1mi_per_res"] = T.lime_1mi / T.residents
    lime = {"trips": int(LM.trips.sum()), "trips_1mi": int(LM.trips_1mi.sum()),
            "trips_1mi_unplaced": int(LM.trips_1mi[~LM.start_tract.isin(tids)].sum()),
            "trips_1mi_same_tract": int(LM.trips_1mi[LM.start_tract == LM.end_tract].sum())}
    T.round(4).to_csv(os.path.join(OUT, "norfolk_topology_tracts.csv"), index=False)

    # ---- Summaries.
    T_ok = T[(T.homes >= 100) & (T.commuters_car > 0)].copy()
    T_ok["reach_q"] = pd.qcut(T_ok.reach, 4, labels=["lowest", "second", "third", "highest"])
    by_reach = []
    for q, d in T_ok.groupby("reach_q", observed=True):
        by_reach.append({"quartile": str(q), "tracts": int(len(d)), "reach_lo": float(d.reach.min()),
                         "reach_hi": float(d.reach.max()), "choice_walk": pooled(d, "walk_car", "commuters_car"),
                         "walk": pooled(d, "walk", "commuters"), "bike": pooled(d, "bike", "commuters"),
                         "in20": pooled(d, "jobs_in20", "res_jobs"), "commuters": int(d.commuters.sum())})
    by_era = []
    for e in ["pre-1930", "1930–45", "1946–70", "1971+"]:
        d = T_ok[T_ok.era == e]
        if len(d):
            by_era.append({"era": e, "tracts": int(len(d)), "reach": float(np.average(d.reach, weights=d.homes)),
                           "choice_walk": pooled(d, "walk_car", "commuters_car"), "walk": pooled(d, "walk", "commuters"),
                           "bike": pooled(d, "bike", "commuters"), "in20": pooled(d, "jobs_in20", "res_jobs"),
                           "funnel_fast": float((d.funnel_fast_share * d.funnel_ft).sum() / d.funnel_ft.sum()),
                           "kept": pooled(d, "jobs_in20", "jobs_crow20")})
    # Funnel: crashes per mile by betweenness decile and speed.
    fun = []
    for dcl in range(10):
        for fast in (False, True):
            d = S[(S.dec == dcl) & ((S.mph >= FAST) == fast)]
            mi = d.len.sum() / 5280
            fun.append({"decile": dcl + 1, "fast": fast, "miles": float(mi), "crashes": int(d.crash.sum()),
                        "deaths": int(d.dead.sum()), "per_mile_year": float(d.crash.sum() / mi / 10) if mi else None})
    # Job hubs: the work tracts with the most primary jobs, and how many of those jobs are held by people living
    # within a 20-minute walk. Each hub is named by the civic league holding most of its jobs.
    work = OD[OD.w_geocode.str.startswith("51710")].assign(wt=lambda d: d.w_geocode.str[:11])
    WAC = pd.read_csv(os.path.join(RAW, "lodes_wac_2023.csv"), dtype={"w_geocode": str}, usecols=["w_geocode", "C000"])
    WAC = WAC.merge(B[["GEOID", "league", "tract"]], left_on="w_geocode", right_on="GEOID")
    hub_league = WAC.dropna(subset=["league"]).groupby(["tract", "league"]).C000.sum().reset_index() \
        .sort_values("C000").groupby("tract").tail(1).set_index("tract").league
    near_jobs = res[res.in20].assign(wt=lambda d: d.w_geocode.str[:11]).groupby("wt").jobs.sum()
    crow_jobs = res[inn & (res.crow_ft <= TWENTY)].assign(wt=lambda d: d.w_geocode.str[:11]).groupby("wt").jobs.sum()
    H = work.groupby("wt").agg(jobs=("jobs", "sum")).join(
        work[work.h_geocode.str.startswith("51710")].groupby("wt").jobs.sum().rename("norfolk_res")).join(
        near_jobs.rename("in20")).join(crow_jobs.rename("crow20")).fillna(0).sort_values("jobs", ascending=False)
    hubs = [{"tract": t, "league": hub_league.get(t), "jobs": int(r.jobs), "norfolk_res": int(r.norfolk_res),
             "in20": int(r.in20), "crow20": int(r.crow20)} for t, r in H.head(10).iterrows()]
    # The same for every Norfolk resident: of jobs within 20 minutes as the crow flies, the share within 20 minutes
    # along streets. Per home tract, it says how much of straight-line nearness the street network keeps.
    necessity = {"walkers": int(T.walk.sum()), "no_car": int(T.walk_nocar.sum()),
                 "top": [{"tract": r.tract, "league": r.league, "walk_nocar": int(r.walk_nocar),
                          "walk_car": int(r.walk_car)}
                         for r in T.sort_values("walk_nocar", ascending=False).head(6).itertuples()]}
    fast_mi = S.len[S.mph >= FAST].sum() / 5280
    slow_mi = S.len[S.mph < FAST].sum() / 5280
    per_mile = {"fast": float(S.crash[S.mph >= FAST].sum() / fast_mi / 10),
                "slow": float(S.crash[S.mph < FAST].sum() / slow_mi / 10),
                "fast_deaths": int(S.dead[S.mph >= FAST].sum()), "deaths": int(S.dead.sum())}
    top_fast = float(top.len[top.mph >= FAST].sum() / top.len.sum())
    all_fast = float(S.len[S.mph >= FAST].sum() / S.len.sum())
    crash_fast = float(S.crash[S.mph >= FAST].sum() / S.crash.sum())
    crash_top = float(S.crash[S.dec == 0].sum() / S.crash.sum())
    rho = lambda x, y: float(pd.Series(x).rank().corr(pd.Series(y).rank()))
    summary = {
        "graph": {k: info[k] for k in ("nodes", "edges")}, "ten_ft": TEN, "twenty_ft": TWENTY, "fast_mph": FAST,
        "city": {"commuters": int(T.commuters.sum()), "walk": int(T.walk.sum()), "walk_car": int(T.walk_car.sum()),
                 "choice_walk": pooled(T, "walk_car", "commuters_car"), "walk_share": pooled(T, "walk", "commuters"),
                 "bike_share": pooled(T, "bike", "commuters"), "res_jobs": int(T.res_jobs.sum()),
                 "in10": pooled(T, "jobs_in10", "res_jobs"), "in20": pooled(T, "jobs_in20", "res_jobs"),
                 "out_near": int(T.jobs_out_near.sum()), "crow20": pooled(T, "jobs_crow20", "res_jobs"),
                 "kept": pooled(T, "jobs_in20", "jobs_crow20")},
        "by_reach": by_reach, "by_era": by_era, "funnel": fun,
        "funnel_summary": {"fast_share_of_network": all_fast, "fast_share_of_top_decile": top_fast,
                           "crashes_on_network": int(S.crash.sum()), "crashes_total": crashes_total,
                           "crash_share_on_fast": crash_fast, "crash_share_on_top_decile": crash_top,
                           "per_mile_year": per_mile},
        "hubs": hubs, "necessity": necessity,
        "rank_correlations": {"reach_vs_choice_walk": rho(T_ok.reach, T_ok.choice_walk),
                              "in20_vs_walk": rho(T_ok.in20_share, T_ok.walk_share),
                              "reach_vs_in20": rho(T_ok.reach, T_ok.in20_share), "tracts": int(len(T_ok))},
        # How the topologies agree, tract by tract: physical measures (rows) against behavioral ones (columns).
        "symmetry": {p: {b: rho(T_ok[p], T_ok[b]) for b in ("choice_walk", "walk_share", "lime_1mi_per_res")}
                     for p in ("reach", "in20_share", "funnel_fast_share")},
        "behavior_agreement": {"choice_walk_vs_lime": rho(T_ok.choice_walk, T_ok.lime_1mi_per_res),
                               "walk_vs_lime": rho(T_ok.walk_share, T_ok.lime_1mi_per_res)},
        "lime": lime,
    }
    with open(os.path.join(OUT, "norfolk_topology.json"), "w") as f:
        json.dump(summary, f, indent=1, ensure_ascii=False)

    # Page data: tracts (with outlines, simplified) and segments of the top two deciles.
    back = Transformer.from_crs(2284, 4326, always_xy=True).transform
    feats = []
    tgeo = dict(tracts)
    keep_cols = ("tract", "league", "era", "homes", "reach", "commuters", "walk", "walk_car", "walk_car_moe",
                 "commuters_car", "choice_walk", "walk_share", "bike_share", "nocar_share", "res_jobs", "in20_share",
                 "in10_share", "funnel_fast_share", "kept", "jobs_crow20", "jobs_in20", "lime_1mi", "residents", "lime_1mi_per_res")
    rows = {r.tract: r._asdict() for r in T.itertuples()}
    for tid, geom in tracts:            # every tract, homes or not (the base and the port have none)
        r = rows.get(tid, {"tract": tid})
        feats.append({"type": "Feature", "geometry": transform(back, geom.simplify(60)).__geo_interface__,
                      "properties": {k: (None if pd.isna(v) else (round(v, 4) if isinstance(v, float) else v))
                                     for k, v in r.items() if k in keep_cols}})
    crash_pts = [[round(x_, 5), round(y_, 5), int(dd)] for x_, y_, dd in
                 zip(K.longitude.astype(float), K.latitude.astype(float), K.number_of_pedestrian_fatalities.fillna(0))]
    lines = []
    for i in np.flatnonzero(decile == 0):
        cs = np.array(segs[i].simplify(15).coords)
        lon, lat = Transformer.from_crs(2284, 4326, always_xy=True).transform(cs[:, 0], cs[:, 1])
        lines.append({"d": int(decile[i]), "f": bool(seg_mph[i] >= FAST), "c": int(seg_crash[i]),
                      "xy": [[round(a_, 5), round(b2, 5)] for a_, b2 in zip(lon, lat)]})
    os.makedirs(STUDY, exist_ok=True)
    with open(os.path.join(STUDY, "topology.json"), "w") as f:
        json.dump({"summary": summary, "tracts": {"type": "FeatureCollection", "features": feats}, "funnel": lines,
                   "crashes": crash_pts},
                  f, separators=(",", ":"), ensure_ascii=False)
    print(json.dumps({k: summary[k] for k in ("city", "by_era", "hubs")},
                     indent=1, ensure_ascii=False))


if __name__ == "__main__":
    main()
