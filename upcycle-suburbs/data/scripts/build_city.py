"""Assets for the rest of the city (city/index.html): the leagues on Study 1's map, coloured by which of the two
things they have, and the commercial nodes placed on the same map. Reads data/output/norfolk_city.json
(analyze_city.py, whose node_blocks() it reuses), study-1/leagues.json (the outlines, in Study 1's pixel space) and data/raw/parcels.geojson (to
rebuild that pixel space); writes city/city.json.

    python3 data/scripts/build_city.py
"""
import json
import os

import numpy as np
from pyproj import Transformer
from shapely import STRtree
from shapely.geometry import Point, shape
from shapely.ops import transform

from analyze_city import node_blocks

HERE = os.path.dirname(__file__)
RAW = os.path.join(HERE, "../raw")
OUTD = os.path.join(HERE, "../output")
STUDY1 = os.path.join(HERE, "../../study-1")
PAGE = os.path.join(HERE, "../../city")
TO_FT = Transformer.from_crs(4326, 2284, always_xy=True).transform
W = 1600                       # must match build_study1.py


def pixel_space():
    """build_study1.py's map frame: parcel bounds in feet, padded 1%, W pixels wide."""
    feats = json.load(open(os.path.join(RAW, "parcels.geojson")))["features"]
    b = [transform(TO_FT, shape(f["geometry"])).bounds for f in feats if f.get("geometry")]
    x0, y0, x1, y1 = min(v[0] for v in b), min(v[1] for v in b), max(v[2] for v in b), max(v[3] for v in b)
    pad = 0.01 * (x1 - x0)
    x0, y0, x1, y1 = x0 - pad, y0 - pad, x1 + pad, y1 + pad
    k = W / (x1 - x0)
    return lambda x, y: (round((x - x0) * k, 1), round((y1 - y) * k, 1)), int(round(W * (y1 - y0) / (x1 - x0)))


def title(s):
    return " ".join(w if w.isupper() and len(w) <= 3 and w not in {"AVE", "RD"} else w.capitalize() for w in s.split())


def main():
    os.makedirs(PAGE, exist_ok=True)
    C = json.load(open(os.path.join(OUTD, "norfolk_city.json")))
    S1 = json.load(open(os.path.join(STUDY1, "leagues.json")))
    px, H = pixel_space()
    assert H == S1["h"], (H, S1["h"])

    rows = {r["league"]: r for r in C["axes"]["table"]}
    leagues = []
    for lg in S1["leagues"]:
        r = rows.get(lg["n"])
        rec = {"n": lg["n"], "d": lg["d"]}
        if r:
            rec.update({"kind": r["kind"], "era": r["era"], "homes": int(r["homes"]), "streets": r["streets"], "shops": r["shops"],
                        "walk": r["median_walk_to_shops_ft"], "q": r["homes_within_quarter_mile_walk_of_shops"],
                        "jobs": r["median_jobs_within_half_mile_walk"], "reach": r["reach_median"],
                        "ints": r["intersections_per_sq_mi"], "park": r["parking_share"], "vpa": r["taxable_value_per_land_acre"]})
        leagues.append(rec)

    # A corner can fall inside several nodes' ground; it belongs to the node with the shop block nearest it.
    blocks = node_blocks()
    owner = {}
    for name, (x, y) in C["nodes_meta"]["corners"].items():
        cand = [n["node"] for n in C["nodes"] if n["reference"] and name in n["reference"]]
        if cand:
            b = blocks[blocks.node.isin(cand)]
            owner[name] = int(b.node.iloc[int(np.argmin(np.hypot(b.x - x, b.y - y)))])
    pd_ = [(f["properties"]["TEXT"], transform(TO_FT, shape(f["geometry"])))
           for f in json.load(open(os.path.join(RAW, "planning_districts.geojson")))["features"] if f.get("geometry")]
    pdt = STRtree([g for _, g in pd_])
    nodes = []
    for n in C["nodes"]:
        x, y = n["centre"]
        district = next((pd_[i][0] for i in pdt.query(Point(x, y), predicate="intersects")), None)
        ref = " and ".join(k for k, v in owner.items() if v == n["node"]) or None
        place = ref or (n["league"] if n["league"] and n["league"] != "No Civic League" else None) \
            or (title(district) if district else None)
        street = title(n["streets"][0]) if n["streets"] else None
        nodes.append({"reference": ref, **{k: n[k] for k in ("node", "league", "shop_jobs", "jobs", "land_acres", "parking_share",
                                           "lot_a_car_sits_in_acres", "largest_lot_acres", "enclosed", "commercial_enclosed",
                                           "parking_to_building_ft", "faces", "fast_share", "value_per_acre", "ped_killed",
                                           "ped_injured", "homes_10min", "homes_nearest", "blocks")},
                      "name": place, "street": street, "streets": [title(s) for s in n["streets"]], "district": district,
                      "xy": px(x, y)})

    out = {"w": W, "h": H, "method": C["method"], "axes": {k: v for k, v in C["axes"].items() if k != "table"},
           "nodes_meta": C["nodes_meta"], "leagues": leagues, "nodes": nodes,
           "corners": {k: px(*v) for k, v in C["nodes_meta"]["corners"].items()}}
    with open(os.path.join(PAGE, "city.json"), "w") as f:
        json.dump(out, f, separators=(",", ":"))
    print(f"city.json: {len(leagues)} outlines ({sum('kind' in r for r in leagues)} scored), {len(nodes)} nodes, "
          f"{os.path.getsize(os.path.join(PAGE, 'city.json')) / 1e3:.0f} KB")


if __name__ == "__main__":
    main()
