"""The same records and plants for the 3D walk (street-smarts, /ghent/), in its survey's frame and by its survey's building
numbers, never by lot.  python3 publish_walk.py all.json plants_survey.json out_folder"""
from paths import GHENT, SURVEY
import base64, json, os, sys
import numpy as np
from shapely.geometry import Point, Polygon
from shapely.ops import unary_union
from shapely.prepared import prep
A, P, out = json.load(open(sys.argv[1])), json.load(open(sys.argv[2])), sys.argv[3]
U = json.load(open("union.json")); s = json.load(open(SURVEY)); ce, cs = np.array(json.load(open(GHENT))["meta"]["centre_ft"]), np.array(s["meta"]["centre_ft"])
dx, dy = (cs - ce) * 0.3048   # taken off an explorer point to get the survey's metres
SOURCE = "github.com/jedelman/jason-edelman.org, ghent-streets/data/scripts/buildings (its README says what is measured, read and drawn, and what every key means)"
of, recs = [[] for _ in s["buildings"]], []
for r in A:
    u = U[r["i"]]; k = u["s"] if u["s"] is not None else u.get("s0")
    if k is None: continue
    of[k].append(len(recs)); recs.append({**{q: v for q, v in r.items() if q not in ("p", "i")}, "o": [round(r["o"][0] - dx, 2), round(r["o"][1] - dy, 2)]})
near = prep(unary_union([Polygon(q).buffer(0) for q in s["league"]]).buffer(60))   # plants the walk can come near
keep = lambda rows: [q for q in rows if near.contains(Point(q[0], q[1]))]
b, at, shapes = base64.b64decode(P["clumps"]), 0, []   # each tree's own run of bytes, so the ones left out take theirs with them
while at < len(b): shapes.append(b[at:at + 1 + 5 * b[at]]); at += len(shapes[-1])
assert len(shapes) == len(P["trees"]) + len(P["more"])
n = len(P["trees"]); shapes = shapes[:n] + [c for q, c in zip(P["more"], shapes[n:]) if near.contains(Point(q[0], q[1]))]
json.dump({"source": SOURCE, "recs": recs, "of": of}, open(os.path.join(out, "buildings.json"), "w"), separators=(",", ":"))
json.dump({"source": SOURCE, "about": P["about"], "trees": P["trees"], "gone": P["gone"], "more": keep(P["more"]), "clumps": base64.b64encode(b"".join(shapes)).decode(), "shrubs": keep(P["shrubs"]), "hedges": keep(P["hedges"])}, open(os.path.join(out, "plants.json"), "w"), separators=(",", ":"))
print(len(recs), "records for", sum(bool(q) for q in of), "of", len(of), "buildings; roofs measured", sum(r["m"] & 1 for r in recs), "fronts read", sum(r["m"] >> 1 & 1 for r in recs), "| trees", len(P["trees"]), "more", len(keep(P["more"])), "shrubs", len(keep(P["shrubs"])), "hedges", len(keep(P["hedges"])))
