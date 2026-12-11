"""The data the public-work page draws: two maps of the harbour (1940 grades; today's households with no car), the
grade table, the work-against-errands estimates, the government strip across metros, the anchors' bus reach, and who
works at them. Projected and simplified here so the page only draws.

Reads data/output/redlining.json and public_work.json, the HOLC polygons and area descriptions, the 2023 block groups,
and the anchors' footprints (data/raw/osm_anchors/, data/raw/tiger_mil/); writes public-work/public-work.json.

    python3 data/scripts/build_public_work_page.py
"""
import json
import math
import os

import shapefile
from shapely.geometry import box, shape
from shapely.ops import unary_union

import public_work as pw
from analyze_public_work import ANCHORS, TIGER_MIL, anchor_bgs
from analyze_redlining import block_groups, holc

HERE = os.path.dirname(__file__)
RAW = os.path.join(HERE, "../raw")
OUT = os.path.join(HERE, "../output")
PAGE = os.path.join(HERE, "../../public-work/public-work.json")
W = 640                                          # map width in SVG units
TOL = 0.00018                                    # simplification, degrees (about 18 m)
SHOW = {"Naval Station Norfolk": "Naval Station Norfolk", "Norfolk Naval Shipyard": "Norfolk Naval Shipyard",
        "Newport News Shipbuilding": "Newport News Shipbuilding", "Norfolk International Terminals": "NIT",
        "Old Dominion University": "ODU", "Norfolk State University": "NSU",
        "Portsmouth Marine Terminal": None, "Newport News Marine Terminal": None, "Hampton University": None,
        "Christopher Newport University": None, "Eastern Virginia Medical School": None,
        "Naval Medical Center Portsmouth": None, "Tidewater Community College - Norfolk Campus": None}


def projector(bounds):
    x0, y0, x1, y1 = bounds
    k = math.cos(math.radians((y0 + y1) / 2))
    s = W / ((x1 - x0) * k)
    return (lambda lon, lat: ((lon - x0) * k * s, (y1 - lat) * s)), round((y1 - y0) * s)


def path(g, P):
    g = g.simplify(TOL, preserve_topology=True)
    out = []
    for poly in getattr(g, "geoms", [g]):
        if poly.geom_type != "Polygon" or poly.is_empty:
            continue
        for ring in [poly.exterior, *poly.interiors]:
            pts = [P(x, y) for x, y in ring.coords]
            if len(pts) < 4:
                continue
            out.append("M" + "L".join(f"{x:.1f},{y:.1f}" for x, y in pts[:-1]) + "Z")
    return "".join(out)


def anchor_shapes():
    polys = {n: [] for n in ANCHORS}
    for _, name, g in pw.osm_polygons():
        if name in polys:
            polys[name].append(g)
    r = shapefile.Reader(os.path.join(RAW, "tiger_mil", "tl_2023_us_mil.shp"))
    for sr in r.iterShapeRecords():
        nm = sr.record.as_dict()["FULLNAME"]
        for a, names in TIGER_MIL.items():
            if nm in names:
                polys[a].append(shape(sr.shape.__geo_interface__))
    return {k: unary_union(v) for k, v in polys.items() if v}


def main():
    R = json.load(open(os.path.join(OUT, "redlining.json")))
    PW = json.load(open(os.path.join(OUT, "public_work.json")))
    H = [h for h in holc() if h["grade"] in ("A", "B", "C", "D")]
    G = block_groups()
    ext = unary_union([h["geom"] for h in H]).bounds
    pad = 0.012
    ext = (ext[0] - pad, ext[1] - pad, ext[2] + pad, ext[3] + pad)
    frame = box(*ext)
    P, height = projector(ext)

    bgs = []
    for gid, g in G.items():
        if not g["geom"].intersects(frame):
            continue
        r = R["block_groups"].get(gid)
        clip = g["geom"].intersection(frame)
        d = path(clip, P)
        if not d:
            continue
        bgs.append(dict(id=gid, d=d, **({k: r[k] for k in ("city", "grade", "d_kind", "carless", "cars_per_hh",
                                                         "black", "income", "households", "j45")} if r else {})))
    areas = []
    for h in sorted(H, key=lambda h: "ABCD".index(h["grade"])):
        areas.append(dict(label=h["label"], grade=h["grade"], d=path(h["geom"], P), location=h["location"],
                          date=h["date"], black_pct=h["black_pct"], occupation=h["occupation"],
                          public_work=h["public_work"]))
    anchors = []
    for name, g in anchor_shapes().items():
        if name not in SHOW or not g.intersects(frame):
            continue
        c = g.intersection(frame).representative_point()
        x, y = P(c.x, c.y)
        anchors.append(dict(name=name, label=SHOW[name], x=round(x, 1), y=round(y, 1),
                            d=path(g.intersection(frame), P)))

    reach = {a: dict(all=v["all"], kind={k: dict(households=x["households"], within45=x["within45"],
                                                   within60=x["within60"]) for k, x in v["kind"].items()},
                     race={k: dict(households=x["households"], within45=x["within45"], within60=x["within60"])
                           for k, x in v["race"].items()})
             for a, v in PW["reach"].items()}
    # who lives beside the biggest yard: block groups whose centre is within 2 km of those it touches
    AB = anchor_bgs(G)
    yard = unary_union([G[i]["geom"] for i in AB["Newport News Shipbuilding"]]).buffer(2 / 111)
    near = [R["block_groups"][i] for i, g in G.items() if i in R["block_groups"] and i not in
            AB["Newport News Shipbuilding"] and g["geom"].centroid.within(yard)]
    hh = sum(r["households"] for r in near)
    near_nns = dict(block_groups=len(near), households=hh,
                    black=round(sum(r["households"] * r["black"] for r in near if r["black"] is not None) / hh, 3))
    out = dict(
        map=dict(w=W, h=height, bgs=bgs, areas=areas, anchors=anchors), near_nns=near_nns,
        quartiles=PW["work_vs_errands"]["quartiles"],
        y1940=R["y1940"], pw1940=R["public_work_by_race_1940"], grades=R["today_by_grade"], d_kind=R["today_d_kind"],
        specs=PW["work_vs_errands"]["specs"], iqr=PW["work_vs_errands"]["iqr"], corr=PW["work_vs_errands"]["corr"],
        measures=PW["measures"], bea=PW["bea"], jobs_2024=PW["jobs_2024"], reach=reach, workers=PW["workers"],
        miles=PW["miles_by_purpose"], sample=PW["sample"],
    )
    os.makedirs(os.path.dirname(PAGE), exist_ok=True)
    with open(PAGE, "w") as f:
        json.dump(out, f, separators=(",", ":"))
    print(f"{len(bgs)} block groups, {len(areas)} areas, {len(anchors)} anchors, {height} high,",
          f"{os.path.getsize(PAGE) / 1e3:.0f} kB")


if __name__ == "__main__":
    main()
