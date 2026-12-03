"""The walk graph every study here shares: Norfolk's street centerlines as a network a person can walk, with
limited-access highways and their ramps left out. Nodes are segment ends rounded to the foot (state plane, feet).

    from walkgraph import walk_graph
    G, nodes, main_ids, segs, props, info = walk_graph()
"""
import collections
import json
import os
import warnings

import numpy as np
from pyproj import Transformer
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from shapely import STRtree
from shapely.geometry import Point, shape
from shapely.ops import transform

warnings.filterwarnings("ignore", category=DeprecationWarning)
RAW = os.path.join(os.path.dirname(__file__), "../raw")
TO_FT = Transformer.from_crs(4326, 2284, always_xy=True).transform
NOT_WALKABLE = {"1", "4"}  # limited-access highways and their ramps ("MISCELLANEOUS STREET")


def walk_graph():
    """Returns the sparse graph G (feet), node coordinates, the node ids of the main connected network, and the
    walkable segments with their properties, plus counts for the method notes."""
    segs, props = [], []
    for f in json.load(open(os.path.join(RAW, "streets.geojson")))["features"]:
        if f.get("geometry") and f["properties"].get("CLASS") not in NOT_WALKABLE:
            segs.append(transform(TO_FT, shape(f["geometry"])))
            props.append(f["properties"])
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
    # Two segments can join the same pair of nodes (a loop court, a split block). A sparse matrix would add their
    # lengths; the walk takes the shorter, so keep the minimum. (Fixed 2026-12-03: 97 pairs had been summed.)
    best = {}
    for r, c, length in zip(rows, cols, lens):
        if length < best.get((r, c), float("inf")):
            best[(r, c)] = length
    rows, cols, lens = [k[0] for k in best], [k[1] for k in best], list(best.values())
    G = coo_matrix((lens, (rows, cols)), shape=(n, n)).tocsr()
    nodes = np.array(list(idx.keys()), dtype=float)
    # The few small islands (a gated court, a base) are left off the main network.
    _, lab = connected_components(G, directed=False)
    main_ids = np.flatnonzero(lab == np.bincount(lab).argmax())
    return G, nodes, main_ids, segs, props, {"nodes": n, "edges": len(lens) // 2, "tees_joined": tees}
