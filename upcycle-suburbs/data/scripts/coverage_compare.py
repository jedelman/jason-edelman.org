"""How Hampton Roads, today and in Aim for 100, measures against other cities' own transit coverage yardsticks.

Jason (12-10): "What coverage do other metros aim for on their transit systems? How does they compare to London, Paris,
and Barcelona?"

The yardsticks, each as its city states it:
  London: share living within 400 m of a bus stop (TfL: 97% in 2021, counting hail-and-ride).
  Barcelona: share within 300 m of a stop on the high-frequency bus network (Nova Xarxa de Bus: 95%).
  Paris: share within 2 km of a rail or metro station once the Grand Paris Express opens (target 90%).
  US frequent networks: share within a quarter mile (400 m) of a stop with service every 15 minutes or better.

Barcelona is measured here too, on the twin map's frame (44 by 36 km, GHSL people, every operator's timetable), so the
same rules run on both sides. Distances are straight lines from each 100 m cell's centre to the nearest stop, which is
how London's and Barcelona's headline figures are drawn. "Every N minutes" is a stop's best single route-direction,
counted over 7-9 a.m. on a weekday (twin_transit.py); Aim for 100's stops are counted from its own timetable, with
today's HRT routes at every 15 minutes as in the needs run.

    python3 data/scripts/coverage_compare.py     (after twin_transit.py and reach/hundred.py)
"""
import base64, csv, gzip, json, os
import numpy as np
from scipy.spatial import cKDTree
import twin

HERE = os.path.dirname(__file__)
RAW = os.path.join(HERE, "../raw")
OUT = os.path.join(HERE, "../output")
U = json.load(open(os.path.join(HERE, "../../unsprawl-hr/unsprawl.json")))
f = twin.FRAMES["hr"]

def unpack(s, dtype):
    return np.frombuffer(gzip.decompress(base64.b64decode(s)), dtype=dtype).reshape(twin.NY, twin.NX)

xs = -twin.W_KM / 2 + (np.arange(twin.NX) + 0.5) * twin.CELL_KM
ys = twin.H_KM / 2 - (np.arange(twin.NY) + 0.5) * twin.CELL_KM
X, Y = np.meshgrid(xs, ys)

def stops_twin(key):
    T = json.load(open(os.path.join(RAW, "twin", f"transit_{key}.json")))
    return [(s["x"], s["y"], s["mode"], s["am"]) for s in T["stops"]]

def stops_hundred():
    G = os.path.join(OUT, "reach_u", "gtfs_hundred")
    pos = {r["stop_id"]: twin.to_km(f, float(r["stop_lon"]), float(r["stop_lat"])) for r in csv.DictReader(open(os.path.join(G, "stops.txt")))}
    route = {r["trip_id"]: (r["route_id"], r["direction_id"]) for r in csv.DictReader(open(os.path.join(G, "trips.txt")))}
    from collections import Counter, defaultdict
    n = Counter()
    for r in csv.DictReader(open(os.path.join(G, "stop_times.txt"))):
        h, m, s = map(int, r["departure_time"].split(":"))
        t = h * 3600 + m * 60 + s
        if 7 * 3600 <= t < 9 * 3600:
            n[(*route[r["trip_id"]], r["stop_id"])] += 1
    best = defaultdict(int)
    for (rid, d, sid), k in n.items():
        best[(sid, "rapid" if rid.startswith("rapid") or rid.startswith("air") else "bus")] = max(best[(sid, "rapid" if rid.startswith("rapid") or rid.startswith("air") else "bus")], k)
    out = [(pos[s][0], pos[s][1], md, k) for (s, md), k in best.items()]
    hrt = [(x, y, md, max(am, 8)) for x, y, md, am in stops_twin("hr")]   # every HRT route at least every 15 min
    return out + hrt

RAILISH = {"metro", "rail", "tram", "rapid"}

def share(pop, S, pred, metres):
    P = [(x, y) for x, y, md, am in S if pred(md, am)]
    if not P:
        return 0.0
    d, _ = cKDTree(P).query(np.c_[X.ravel(), Y.ravel()], k=1)
    w = pop.ravel()
    return float(w[d * 1000 <= metres].sum() / w.sum())

def measure(pop, S):
    return {
        "london_400m_any_stop": share(pop, S, lambda md, am: am > 0, 400),
        "london_600m_any_stop": share(pop, S, lambda md, am: am > 0, 600),
        "barcelona_300m_every_8min": share(pop, S, lambda md, am: am >= 15, 300),
        "barcelona_300m_every_10min": share(pop, S, lambda md, am: am >= 12, 300),
        "us_400m_every_15min": share(pop, S, lambda md, am: am >= 8, 400),
        "paris_2km_rail_or_rapid": share(pop, S, lambda md, am: md in RAILISH, 2000),
        "paris_800m_rail_or_rapid": share(pop, S, lambda md, am: md in RAILISH, 800),
        "people": float(pop.sum()),
    }

res = {
    "hr_today": measure(unpack(U["today"]["pop"], np.uint16).astype(float) / 4, stops_twin("hr")),
    "hr_hundred": measure(unpack(U["after"]["pop"], np.uint16).astype(float) / 4, stops_hundred()),
    "bcn_today": measure(np.load(os.path.join(RAW, "twin", "grid_bcn.npz"))["pop"], stops_twin("bcn")),
}
json.dump(res, open(os.path.join(OUT, "coverage_compare.json"), "w"), indent=1)
for k, v in res.items():
    print(k, {a: (round(b, 3) if b < 10 else round(b)) for a, b in v.items()})

# Check: Barcelona city alone, against the city's own "95% within 300 m of a high-frequency bus" (Nova Xarxa de Bus).
from shapely.geometry import LineString, Point
from shapely.ops import polygonize, unary_union
from shapely import contains_xy
fb = twin.FRAMES["bcn"]
A = json.load(open(os.path.join(RAW, "twin", "osm_admin", "bcn_munis.json")))
rel = next(e for e in A["elements"] if e.get("id") == 347950)
lines = [LineString([twin.to_km(fb, p["lon"], p["lat"]) for p in m["geometry"]]) for m in rel["members"]
         if m["type"] == "way" and m.get("role") in ("outer", "") and len(m.get("geometry", [])) > 1]
city = unary_union(list(polygonize(unary_union(lines))))
inside = contains_xy(city, X, Y)
popb = np.load(os.path.join(RAW, "twin", "grid_bcn.npz"))["pop"] * inside
Sb = stops_twin("bcn")
res["bcn_city"] = measure(popb, Sb)
res["bcn_city"]["city_km2"] = city.area
res["bcn_city"]["barcelona_300m_bus_every_8min"] = share(popb, Sb, lambda md, am: md == "bus" and am >= 15, 300)
res["bcn_city"]["barcelona_300m_bus_every_10min"] = share(popb, Sb, lambda md, am: md == "bus" and am >= 12, 300)
res["bcn_city"]["barcelona_300m_bus_every_15min"] = share(popb, Sb, lambda md, am: md == "bus" and am >= 8, 300)
json.dump(res, open(os.path.join(OUT, "coverage_compare.json"), "w"), indent=1)
print("bcn_city", {a: (round(b, 3) if b < 10 else round(b)) for a, b in res["bcn_city"].items()})
