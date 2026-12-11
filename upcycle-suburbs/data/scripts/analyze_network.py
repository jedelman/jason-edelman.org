"""The connectome of each neighborhood: how its streets join, and how much of what's around a home a person can
reach on foot.

Per civic league:
  - reach: of the parcels within a ten-minute walk as the crow flies (840 m), the share a person can reach in ten
    minutes along streets, from each block with homes (home-weighted median). A grid reaches most of its circle; a
    subdivision of loops and cul-de-sacs reaches less, because the walk has to go around.
  - meshedness: how many loops the street network has, from 0 (a tree: every route is the only route) to 1 (a full
    triangulated mesh); a square grid is about 0.5 (Buhl and others' coefficient, (E - V + 1) / (2V - 5), counted on
    the network with its bends removed, so only junctions and dead ends are nodes).
  - junctions per square mile and the share of them that are dead ends, from analyze_norfolk.py.

Reads data/raw/ and data/output/norfolk_leagues.csv, writes data/output/norfolk_network.csv and
data/output/norfolk_network_eras.json.

    python3 data/scripts/analyze_network.py
"""
import collections
import json
import os

import numpy as np
import pandas as pd
from pyproj import Transformer
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
from shapely import STRtree, points
from shapely.geometry import shape
from shapely.ops import transform

from walkgraph import RAW, TO_FT, walk_graph

OUT = os.path.join(os.path.dirname(__file__), "../output")
PROJ = Transformer.from_crs(4326, 2284, always_xy=True)
SHED = 10 * 60 * 1.4 * 3.28084       # ten minutes at 1.4 m/s, feet
ERAS = ["pre-1930", "1930–45", "1946–70", "1971+"]


def era(y):
    if pd.isna(y):
        return None
    return "pre-1930" if y < 1930 else "1930–45" if y < 1946 else "1946–70" if y < 1971 else "1971+"


def parcels_at_nodes(nodes, main_ids, kd):
    """Parcels (every kind: homes, shops, parks, schools) counted at their nearest street node."""
    J = pd.read_csv(os.path.join(RAW, "norfolk_parcels_joined.csv"), low_memory=False)
    J = J[J.x.notna()]
    pnode = main_ids[kd.query(J[["x", "y"]].to_numpy())[1]]
    return np.bincount(pnode, minlength=len(nodes))


def reach(G, nodes, parcels_at, src, limit=SHED):
    """For each source node: parcels reachable within `limit` feet along streets / parcels within that straight-line
    radius."""
    held = np.flatnonzero(parcels_at)
    hkd = cKDTree(nodes[held])
    out = {}
    for k in range(0, len(src), 300):
        chunk = src[k:k + 300]
        D = dijkstra(G, indices=chunk, limit=limit)
        for s, row in zip(chunk, D):
            walk = parcels_at[np.isfinite(row)].sum()
            crow = parcels_at[held[hkd.query_ball_point(nodes[s], limit)]].sum()
            out[s] = walk / crow if crow else np.nan
    return out


def main():
    G, nodes, main_ids, segs, props, info = walk_graph()
    kd = cKDTree(nodes[main_ids])
    leagues = [(f["properties"]["LEAGUE"].strip(), transform(TO_FT, shape(f["geometry"])).buffer(0))
               for f in json.load(open(os.path.join(RAW, "civic_leagues.geojson")))["features"]]
    names = [n for n, _ in leagues]
    tree = STRtree([g for _, g in leagues])
    parcels_at = parcels_at_nodes(nodes, main_ids, kd)

    # Blocks with homes, at their nearest street node.
    b = pd.read_csv(os.path.join(RAW, "census_blocks_2020.csv"), dtype={"GEOID": str})
    b = b[b.HU100 > 0].copy()
    bx, by = PROJ.transform(b.INTPTLON.to_numpy(float), b.INTPTLAT.to_numpy(float))
    b["node"] = main_ids[kd.query(np.column_stack([bx, by]))[1]]
    lid = tree.query(points(bx, by), predicate="intersects")
    b["league"] = None
    b.iloc[lid[0], b.columns.get_loc("league")] = [names[i] for i in lid[1]]

    b["reach"] = b.node.map(reach(G, nodes, parcels_at, np.unique(b.node.to_numpy())))

    # Meshedness per league on the junction graph: drop bend nodes (degree 2), so E - V counts loops only.
    deg = np.diff(G.indptr)
    junction = deg != 2
    seg_league = collections.defaultdict(list)
    for i, g in enumerate(segs):
        for j in tree.query(g.centroid, predicate="intersects"):
            seg_league[names[j]].append(i)
    key = lambda c: (round(c[0]), round(c[1]))
    rows = []
    L = pd.read_csv(os.path.join(OUT, "norfolk_leagues.csv"))
    idx = {tuple(map(int, xy)): n for n, xy in enumerate(nodes)}
    for n in names:
        es = seg_league.get(n, [])
        vs = collections.Counter()
        E = 0
        for i in es:
            a, z = key(segs[i].coords[0]), key(segs[i].coords[-1])
            if a == z:
                continue
            E += 1
            vs[a] += 1
            vs[z] += 1
        # each bend node joins two edges into one: remove it and one edge
        bends = sum(1 for v, d in vs.items() if d == 2 and v in idx and not junction[idx[v]])
        V, E = len(vs) - bends, E - bends
        mesh = (E - V + 1) / (2 * V - 5) if V > 5 else np.nan
        h = b[b.league == n].dropna(subset=["reach"])
        med = np.nan
        if len(h):
            o = h.sort_values("reach")
            med = float(o.reach.to_numpy()[np.searchsorted(o.HU100.cumsum().to_numpy(), o.HU100.sum() / 2)])
        rows.append({"league": n, "junctions": V, "links": E, "meshedness": mesh, "reach_median": med})
    N = pd.DataFrame(rows).merge(L[["league", "median_sf_year_built", "housing_units_2020", "taxable_value",
                                    "intersections_per_sq_mi", "dead_end_share"]], on="league", how="left")
    N["era"] = N.median_sf_year_built.map(era)
    N.round(3).to_csv(os.path.join(OUT, "norfolk_network.csv"), index=False)

    ok = N[(N.housing_units_2020 >= 150) & (N.taxable_value > 0) & N.era.notna() & (N.league != "No Civic League")]
    eras = []
    for e in ERAS:
        x = ok[ok.era == e]
        hb = b[b.league.isin(x.league)].dropna(subset=["reach"]).sort_values("reach")
        eras.append({
            "era": e, "leagues": int(len(x)),
            "reach_median": float(hb.reach.to_numpy()[np.searchsorted(hb.HU100.cumsum().to_numpy(),
                                                                       hb.HU100.sum() / 2)]),
            "meshedness_median": float(x.meshedness.median()),
            "junctions_per_sq_mi": float(x.intersections_per_sq_mi.median()),
            "dead_end_share": float(x.dead_end_share.median()),
        })
    with open(os.path.join(OUT, "norfolk_network_eras.json"), "w") as f:
        json.dump({"eras": eras, "shed_ft": SHED}, f, indent=1, ensure_ascii=False)
    print(pd.DataFrame(eras).round(3).to_string(index=False))
    show = ["Ghent Neighborhood League", "West Ghent", "Downtown Norfolk Civic League", "Military Circle", "Janaf",
            "East Ocean View", "Norview", "Greenwood and Elmhurst and Norview Heights", "Lake Taylor"]
    print(N[N.league.isin(show)][["league", "era", "meshedness", "reach_median", "intersections_per_sq_mi",
                                  "dead_end_share"]].round(3).to_string(index=False))


if __name__ == "__main__":
    main()
