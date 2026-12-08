"""The rest of the city: what Studies 1-4 say about Norfolk beyond the places they measured.

Leagues on two axes. Every civic league with 200+ homes, scored on two things the studies measured citywide:
  connected streets  intersections per square mile, reach, meshedness and dead ends (Studies 1 and 2), each as a rank
                     score, averaged
  shops within a walk  the walk to the nearest shop cluster, the share of homes within a quarter-mile walk of one, and
                     the jobs within a half-mile walk (Study 1), the same way
Across leagues the two barely move together (the measures inside each axis do), so a league can have either without
the other. Read with the tract-level behaviour from Study 3: walking to work by choice and short scooter trips per
resident, against reach and jobs within a 20-minute walk, each with the other held fixed (rank partial correlation).

Commercial nodes. Every census block with 5+ retail and food jobs (LODES 2023: Study 1's shop clusters), linked to
any other within 660 ft (an eighth of a mile, block centre to block centre); a node is a linked group with 100+ shop
jobs. Its ground is the census blocks that hold its shop jobs and everything within 330 ft of them (across the street
and the lots that face it), less water, so a mall's superblock counts whole. For each node:
  parking            share of the ground in parking, and the lot a car sits in (Study 4: lots with gaps of 10 ft
                     closed; the area-weighted mean of the lot pieces inside)
  rooms              Study 4's isovists over the node's ground: share of open ground enclosed (half the rays meet a
                     building within 100 ft), the same for the commercially zoned part, and from a parking space to the
                     nearest building
  fast               share of the walkable street length in it posted 35 mph or more (Study 3's rule)
  value              taxable value per parcel acre, parcels whose point falls inside (assessor, 2025)
  pedestrians        killed or injured in crashes inside it, 2016-2025 (the city's crash file; counts, not risk)
  homes              housing units (2020 census blocks) within a 10-minute walk (840 m at 1.4 m/s, Study 3's) along
                     the walk graph from any street corner on or inside its blocks, and those for whom it's the
                     nearest node within that walk
The three Study 4 corners (Ghent's, Wards Corner's, Military Circle's) and Granby Street downtown are found by the
node that holds each, to read the rest against.

Limits: LODES places jobs at the block of the employer's establishment as reported, so a chain's jobs can sit at
its office; footprints carry no heights; parking is the city's planimetric layer (Study 4's surfaces page found
unmapped parking and gravel yards it misses); a node's ground is its blocks plus a fixed 330 ft, not its real edge. It's a
cross-section: it says where the city's shops are seas and how many homes are a walk from them, not why, nor what a
change would bring.

Reads data/raw/ (with fetch_blocks.py's block outlines) and data/output/ (Studies 1-4); writes data/output/norfolk_city.json and norfolk_city_nodes.csv.

    python3 data/scripts/analyze_city.py      (~10 min, most of it the rooms)
"""
import json
import os
import time

import numpy as np
import pandas as pd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.spatial import cKDTree
from shapely import STRtree, contains_xy
from shapely.geometry import Point
from shapely.ops import unary_union

from analyze_spaces import ACRE, GAP, geoms, layers, rooms
from analyze_topology import FAST, TEN, speed
from walkgraph import RAW, TO_FT, walk_graph

HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, "../output")
SHOP_MIN = 5          # Study 1's shop cluster
LINK = 660            # ft between shop blocks in one node
NODE_MIN = 100        # shop jobs in a node
EDGE = 330            # ft round the node's blocks: its ground
MIN_HOMES = 200       # a league in the axes
CORNERS = {"Ghent's corner": (("COLLEY",), ("21ST",)), "Wards Corner": (("GRANBY",), ("LITTLE CREEK",)),
           "Military Circle": (("MILITARY HIGHWAY",), ("VIRGINIA BEACH",)), "Granby Street downtown": (("GRANBY",), ("CITY HALL",))}


def rank_z(s):
    r = s.rank()
    return (r - r.mean()) / r.std()


def partial(T, y, x, c):
    """Rank partial correlation of y and x, with c held fixed."""
    d = T[[y, x, c]].dropna().rank()
    rx = d[x] - np.polyval(np.polyfit(d[c], d[x], 1), d[c])
    ry = d[y] - np.polyval(np.polyfit(d[c], d[y], 1), d[c])
    return float(np.corrcoef(rx, ry)[0, 1])


def league_axes():
    L = pd.read_csv(os.path.join(OUT, "norfolk_leagues.csv"))
    M = pd.read_csv(os.path.join(OUT, "norfolk_mixture.csv"))
    N = pd.read_csv(os.path.join(OUT, "norfolk_network.csv"))
    P = pd.read_csv(os.path.join(OUT, "norfolk_pipes.csv"))
    K = pd.read_csv(os.path.join(OUT, "norfolk_parking_leagues.csv"))
    frames = [L[["league", "taxable_value_per_land_acre", "intersections_per_sq_mi", "dead_end_share", "sf_zoned_share_of_parcel_acres"]],
              M[["league", "homes", "era", "median_walk_to_shops_ft", "homes_within_quarter_mile_walk_of_shops",
                 "median_jobs_within_half_mile_walk", "share_without_a_car", "residents_jobs_per_land_acre"]],
              N[["league", "meshedness", "reach_median"]], P[["league", "sewer_ft_per_home"]],
              K[["league", "parking_share", "lot_a_car_sits_in_acres"]]]
    frames = [f[f.league != "No Civic League"].drop_duplicates("league") for f in frames]
    d = frames[0]
    for f in frames[1:]:
        d = d.merge(f, on="league", how="outer")
    d = d[d.homes >= MIN_HOMES].copy()
    d["streets"] = (rank_z(d.intersections_per_sq_mi) + rank_z(d.reach_median) + rank_z(d.meshedness)
                    - rank_z(d.dead_end_share)) / 4
    d["shops"] = (-rank_z(d.median_walk_to_shops_ft) + rank_z(d.homes_within_quarter_mile_walk_of_shops)
                  + rank_z(d.median_jobs_within_half_mile_walk)) / 3
    d = d.dropna(subset=["streets", "shops"]).copy()   # a league with no corner has no reach
    d["kind"] = np.select([(d.streets >= 0) & (d.shops >= 0), (d.streets >= 0) & (d.shops < 0), (d.streets < 0) & (d.shops >= 0)],
                          ["both", "streets, no shops", "shops, few streets"], "neither")
    inner = lambda cols: float(np.nanmean([d[a].corr(d[b], method="spearman") for i, a in enumerate(cols) for b in cols[i + 1:]]))
    st_cols = ["intersections_per_sq_mi", "reach_median", "meshedness"]
    sh_cols = ["median_walk_to_shops_ft", "homes_within_quarter_mile_walk_of_shops", "median_jobs_within_half_mile_walk"]
    signs = {"median_walk_to_shops_ft": -1}
    sd = d.assign(**{c: d[c] * signs.get(c, 1) for c in sh_cols})
    kinds = []
    for k, g in d.groupby("kind"):
        kinds.append(dict(kind=k, leagues=int(len(g)), homes=int(g.homes.sum()),
                          median_walk_to_shops_ft=float(g.median_walk_to_shops_ft.median()),
                          homes_within_quarter_mile=float((g.homes_within_quarter_mile_walk_of_shops * g.homes).sum() / g.homes.sum()),
                          reach=float(g.reach_median.median()), intersections_per_sq_mi=float(g.intersections_per_sq_mi.median()),
                          value_per_acre=float(g.taxable_value_per_land_acre[g.taxable_value_per_land_acre > 0].median()), sewer_ft_per_home=float(g.sewer_ft_per_home.median()),
                          parking_share=float(g.parking_share.median()), sf_zoned_share=float(g.sf_zoned_share_of_parcel_acres.median()),
                          no_car_share=float((g.share_without_a_car * g.homes).sum() / g.homes.sum()),
                          eras={str(e): int(n) for e, n in g.era.value_counts().items()}))
    T = pd.read_csv(os.path.join(OUT, "norfolk_topology_tracts.csv"))
    T = T[T.homes >= MIN_HOMES]
    behaviour = {y: dict(reach=float(T[y].corr(T.reach, method="spearman")), jobs=float(T[y].corr(T.in20_share, method="spearman")),
                         reach_with_jobs_fixed=partial(T, y, "reach", "in20_share"),
                         jobs_with_reach_fixed=partial(T, y, "in20_share", "reach"))
                 for y in ("choice_walk", "lime_1mi_per_res")}
    tv = d[d.taxable_value_per_land_acre > 0]        # public housing is tax-exempt: leave it out of value
    out = dict(leagues=int(len(d)), homes=int(d.homes.sum()),
               within_streets=inner(st_cols), within_shops=float(np.nanmean([sd[a].corr(sd[b], method="spearman")
                                                                            for i, a in enumerate(sh_cols) for b in sh_cols[i + 1:]])),
               between=float(d.streets.corr(d.shops, method="spearman")),
               parking_vs_shops=float(d.parking_share.corr(d.shops, method="spearman")),
               value_vs_streets=float(tv.taxable_value_per_land_acre.corr(tv.streets, method="spearman")),
               value_vs_shops=float(tv.taxable_value_per_land_acre.corr(tv.shops, method="spearman")),
               kinds=kinds, tracts=int(len(T)), behaviour=behaviour,
               table=d[["league", "era", "homes", "streets", "shops", "kind", "median_walk_to_shops_ft",
                        "homes_within_quarter_mile_walk_of_shops", "median_jobs_within_half_mile_walk", "reach_median",
                        "intersections_per_sq_mi", "parking_share", "taxable_value_per_land_acre"]]
               .round(4).replace({np.nan: None}).to_dict("records"))
    return out


def corner_points():
    S = [(p.get("FULLNAME") or "", g) for p, g in geoms("streets")]
    road = lambda pat: unary_union([g for n, g in S if all(x in n for x in pat)])
    out = {}
    for name, (a, b) in CORNERS.items():
        c = road(a).intersection(road(b))
        if not c.is_empty:
            out[name] = (c.centroid.x, c.centroid.y)
    return out


def node_blocks():
    """Shop blocks (5+ retail and food jobs) linked within LINK ft; nodes of 100+ shop jobs, numbered largest first."""
    s = pd.read_csv(os.path.join(RAW, "norfolk_shop_blocks.csv"), dtype={"GEOID": str})
    s = s[s.shop >= SHOP_MIN].reset_index(drop=True)
    xy = s[["x", "y"]].to_numpy()
    pairs = cKDTree(xy).query_pairs(LINK, output_type="ndarray")
    A = coo_matrix((np.ones(len(pairs)), (pairs[:, 0], pairs[:, 1])), shape=(len(s), len(s)))
    _, s["node"] = connected_components(A, directed=False)
    size = s.groupby("node").shop.sum()
    keep = size[size >= NODE_MIN].index
    s = s[s.node.isin(keep)].copy()
    s["node"] = s.node.map({n: k for k, n in enumerate(size[keep].sort_values(ascending=False).index)})
    return s


def nodes():
    t = time.time()
    s = node_blocks()

    L = layers()
    water = unary_union(L["water"])
    sea = unary_union([p.buffer(GAP) for p in L["park"]]).buffer(-GAP)
    lots = [g for g in getattr(sea, "geoms", [sea]) if g.area > 0]
    lt = STRtree(lots)
    streets = [(p, g) for p, g in geoms("streets") if p.get("CLASS") not in {"1", "4"}]
    stt = STRtree([g for _, g in streets])
    pj = pd.read_csv(os.path.join(RAW, "norfolk_parcels_joined.csv"), usecols=["gpin", "acres", "taxable_value", "x", "y"])
    pj = pj.dropna(subset=["x", "y"])
    cr = pd.read_csv(os.path.join(RAW, "crashes.csv"), usecols=["datetime", "number_of_pedestrian_fatalities",
                                                                 "number_of_pedestrians_injured", "latitude", "longitude"])
    cr["year"] = pd.to_datetime(cr.datetime, errors="coerce", utc=True).dt.year
    cr = cr[cr.year.between(2016, 2025) & cr.latitude.notna()]
    cxy = np.array([TO_FT(float(lo), float(la)) for lo, la in zip(cr.longitude, cr.latitude)])
    cr["x"], cr["y"] = cxy[:, 0], cxy[:, 1]
    lg = [(p["LEAGUE"].strip(), g) for p, g in geoms("civic_leagues")]
    outline = {p["GEOID"]: g for p, g in geoms("census_blocks_2020")}
    lgt = STRtree([g for _, g in lg])
    print(f"{s.node.nunique()} nodes, {int(s.shop.sum())} shop jobs; layers in {time.time() - t:.0f}s", flush=True)

    # Homes within a 10-minute walk of each node, along the walk graph (Study 1's snapping).
    G, gnodes, main_ids, _, _, info = walk_graph()
    kd = cKDTree(gnodes[main_ids])
    b = pd.read_csv(os.path.join(RAW, "census_blocks_2020.csv"), dtype={"GEOID": str})
    bxy = np.array([TO_FT(float(x), float(y)) for x, y in zip(b.INTPTLON, b.INTPTLAT)])
    snap, k = kd.query(bxy)
    hnode = main_ids[k]
    homes = b.HU100.to_numpy()
    _, sk = kd.query(s[["x", "y"]].to_numpy())
    s["gnode"] = main_ids[sk]
    nn = s.node.nunique()
    missing = sorted(set(s.GEOID) - set(outline))
    if missing:
        print(f"  {len(missing)} shop blocks without an outline (circle of 660 ft used): {missing[:5]}", flush=True)
    area = {n: unary_union([outline[g] if g in outline else Point(x, y).buffer(660, quad_segs=16)
                            for g, x, y in s[s.node == n][["GEOID", "x", "y"]].itertuples(index=False)]) for n in range(nn)}
    walk = np.full((nn, len(b)), np.inf)
    gx, gy = gnodes[main_ids, 0], gnodes[main_ids, 1]
    for n in range(nn):
        on = main_ids[contains_xy(area[n].buffer(50), gx, gy)]
        D = dijkstra(G, indices=np.unique(np.r_[s[s.node == n].gnode.to_numpy(), on]), min_only=True, limit=TEN)
        walk[n] = D[hnode] + snap
    nearest = walk.argmin(0)
    near_ok = walk.min(0) <= TEN

    cp = corner_points()
    rows = []
    for n in range(nn):
        blk = s[s.node == n]
        ground = area[n].buffer(EDGE, quad_segs=16).difference(water)
        land = ground.area
        pa = np.array([lots[i].intersection(ground).area for i in lt.query(ground)])
        P = pa.sum()
        r, _ = rooms(ground, L)
        ln = fast = 0.0
        names = {}
        for i in stt.query(ground):
            p, g = streets[i]
            seg = g.intersection(ground).length
            if seg <= 0:
                continue
            ln += seg
            if speed(p) >= FAST:
                fast += seg
            nm = (p.get("FULLNAME") or "").strip()
            if nm:
                names[nm] = names.get(nm, 0) + seg
        inside = contains_xy(ground, pj.x.to_numpy(), pj.y.to_numpy())
        acres = pj.acres[inside].sum()
        cin = contains_xy(ground, cr.x.to_numpy(), cr.y.to_numpy())
        cx, cy = np.average(blk.x, weights=blk.shop), np.average(blk.y, weights=blk.shop)
        league = next((lg[i][0] for i in lgt.query(Point(cx, cy), predicate="intersects")), None)
        ref = [name for name, (x, y) in cp.items() if ground.contains(Point(x, y))]
        within = walk[n] <= TEN
        rows.append(dict(
            node=n, reference=" and ".join(ref) if ref else None, league=league,
            streets=[k for k, _ in sorted(names.items(), key=lambda kv: -kv[1])[:3]],
            centre=[round(cx), round(cy)], blocks=int(len(blk)), shop_jobs=int(blk.shop.sum()), jobs=int(blk.jobs.sum()),
            land_acres=land / ACRE, parking_share=P / land, lot_a_car_sits_in_acres=float((pa ** 2).sum() / P / ACRE) if P else 0.0,
            largest_lot_acres=float(max([lots[i].area for i in lt.query(ground) if lots[i].intersects(ground)] or [0]) / ACRE),
            enclosed=r["enclosed"], commercial_enclosed=r["zoning"].get("commercial", {}).get("enclosed"),
            parking_to_building_ft=r["parking_to_building_ft"]["median"], faces=r["faces_at_enclosed"]["parcel"],
            fast_share=fast / ln if ln else None, street_ft=ln,
            value_per_acre=float(pj.taxable_value[inside].sum() / acres) if acres else None,
            ped_killed=int(cr.number_of_pedestrian_fatalities[cin].sum()), ped_injured=int(cr.number_of_pedestrians_injured[cin].sum()),
            homes_10min=int(homes[within].sum()), homes_nearest=int(homes[within & near_ok & (nearest == n)].sum())))
        print(f"node {n} ({rows[-1]['reference'] or league}; {', '.join(rows[-1]['streets'][:2])}): {int(blk.shop.sum())} shop jobs, "
              f"parking {P / land:.0%}, enclosed {r['enclosed']:.0%}, fast {rows[-1]['fast_share'] or 0:.0%}, "
              f"homes {rows[-1]['homes_10min']} ({time.time() - t:.0f}s)", flush=True)
    D = pd.DataFrame(rows)
    covered = float(homes[near_ok].sum() / homes.sum())
    sb = pd.read_csv(os.path.join(RAW, "norfolk_shop_blocks.csv"))
    w = pd.read_csv(os.path.join(RAW, "lodes_wac_2023.csv"))
    return D, dict(shop_blocks=int((sb.shop >= SHOP_MIN).sum()),
                   shop_jobs_city=int((w.CNS07 + w.CNS18).sum()),     # retail + accommodation and food, every block
                   shop_jobs_in_nodes=int(s.shop.sum()), homes=int(homes.sum()), homes_within_10min_of_a_node=covered,
                   corners={k: [round(v[0]), round(v[1])] for k, v in cp.items()})


def main():
    t = time.time()
    axes = league_axes()
    print(f"axes: {axes['leagues']} leagues; within streets {axes['within_streets']:.2f}, within shops "
          f"{axes['within_shops']:.2f}, between {axes['between']:.2f} ({time.time() - t:.0f}s)", flush=True)
    D, meta = nodes()
    D.to_csv(os.path.join(OUT, "norfolk_city_nodes.csv"), index=False, float_format="%.4f")
    out = dict(method=dict(shop_min=SHOP_MIN, link_ft=LINK, node_min_shop_jobs=NODE_MIN, edge_ft=EDGE, ten_min_ft=TEN,
                           fast_mph=FAST, min_homes=MIN_HOMES), axes=axes, nodes_meta=meta,
               nodes=json.loads(D.to_json(orient="records", double_precision=4)))
    json.dump(out, open(os.path.join(OUT, "norfolk_city.json"), "w"), indent=1)
    print(f"done in {time.time() - t:.0f}s", flush=True)


if __name__ == "__main__":
    main()
