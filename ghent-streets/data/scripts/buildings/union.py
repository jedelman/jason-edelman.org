# Every footprint either model draws, once, in absolute state-plane feet and in the explorer's metres.
import os
from paths import GHENT, HERE, SURVEY
import json, numpy as np
from shapely.geometry import Polygon
FT = 0.3048
e = json.load(open(GHENT)); s = json.load(open(SURVEY))
ce, cs = np.array(e["meta"]["centre_ft"]), np.array(s["meta"]["centre_ft"])
off = (cs - ce) * FT   # add to a survey point to get explorer metres
print("offset", off)
U = []; key = {}
for i, b in enumerate(s["buildings"]):
    p = (np.array(b["poly"]) + off); c = Polygon(p).centroid
    U.append({"s": i, "e": None, "parcel": b["parcel"], "type": b["type"], "h": b["h"], "in": b["in_area"], "poly": p.round(2).tolist()}); key[(round(c.x), round(c.y))] = len(U) - 1
hit = 0
for i, b in enumerate(e["buildings"]):
    if len(b["poly"]) < 3: continue
    P = Polygon(b["poly"]); c = P.centroid; k = None
    for dx in (0, 1, -1):
        for dy in (0, 1, -1):
            k = key.get((round(c.x) + dx, round(c.y) + dy)) if k is None else k
    if k is not None and abs(Polygon(U[k]["poly"]).area - P.area) < 0.1 * P.area + 3: U[k]["e"] = i; U[k]["parcel"] = U[k]["parcel"] or b["parcel"]; hit += 1
    else: U.append({"s": None, "e": i, "parcel": b["parcel"], "type": None, "h": b["h"], "in": False, "poly": b["poly"]})
# rows of houses drawn as one footprint: one footprint a house, each on the lot it stands on
LOT = [(p["gpin"], Polygon(p["poly"])) for p in e["parcels"]]
for q in json.load(open(os.path.join(HERE, "splits.json")))["splits"]:
    u = next(u for u in U if u["e"] == q["e"]); u["poly"] = q["polys"][0]; whole = dict(u)
    for poly in q["polys"][1:]:
        c = Polygon(poly).representative_point(); U.append({**whole, "s": None, "poly": poly, "parcel": next((g for g, P in LOT if P.contains(c)), whole["parcel"]), "in": False, "s0": whole["s"]})
    c = Polygon(u["poly"]).representative_point(); u["parcel"] = next((g for g, P in LOT if P.contains(c)), u["parcel"])
print(len(s["buildings"]), "survey;", len(e["buildings"]), "explorer;", hit, "shared;", len(U), "in all")
json.dump(U, open("union.json", "w"))
xy = np.array([p for u in U for p in u["poly"]]); print("extent", xy.min(0), xy.max(0), "ft", xy.min(0) / FT + ce, xy.max(0) / FT + ce)
import collections; print(collections.Counter(u["type"] for u in U))
