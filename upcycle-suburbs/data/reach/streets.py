"""The region's streets as a bus sees them, and how fast HRT's buses really go on each kind of road.

Streets: OpenStreetMap (raw/bikeweek/osm, fetched for the bike week), residential streets and up, one-way rules kept, nothing inside a base
except its through roads. Speeds: every hop between two stops in HRT's weekday timetable from 7 am to 7 pm is laid on its shortest path along
those streets, and least squares gives each kind of road the speed that best explains all the hops' times, stops and lights included.

    python3 reach/streets.py      # from data/, about a minute; writes raw/whole/streets.pkl and output/bus_speeds.json
"""
import os; os.environ["GROUND"] = "whole"                                 # the whole region (scripts/twin.py)
import csv, glob, json, math, os, pickle, sys
from collections import Counter, defaultdict
import numpy as np
from scipy.optimize import nnls
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__)); DATA = os.path.normpath(os.path.join(HERE, "..")); sys.path.insert(0, os.path.join(DATA, "scripts"))
KY, KX = 111195.0, 88920.9356                       # meters a degree, as the bike week's graph
KIND = {"motorway": "freeway", "motorway_link": "freeway", "trunk": "main road", "trunk_link": "main road", "primary": "main road", "primary_link": "main road",
        "secondary": "main road", "secondary_link": "main road", "tertiary": "collector", "tertiary_link": "collector", "unclassified": "street", "residential": "street", "living_street": "street"}
KINDS = ["freeway", "main road", "collector", "street"]
CACHE = os.path.join(DATA, "raw", "whole", "streets.pkl")


def xy(lat, lon): return lon * KX, lat * KY


def build():
    import unsprawl as U, upcycle_in_place as I, twin
    G = I.grid(); f = G["f"]; mil = G["c"] == U.C["military"]
    ways = {}
    for p in glob.glob(os.path.join(DATA, "raw", "bikeweek", "osm", "*.json")) + glob.glob(os.path.join(DATA, "raw", "whole", "osm", "*.json")):
        for e in json.load(open(p))["elements"]:
            t = e.get("tags", {})
            if e["type"] == "way" and t.get("highway") in KIND and t.get("access") not in ("private", "no", "military") and t.get("bus") != "no": ways[e["id"]] = e
    idx, pts, rows = {}, [], []
    for e in ways.values():
        t = e["tags"]; k = KINDS.index(KIND[t["highway"]]); one = t.get("oneway"); one = {"yes": 1, "true": 1, "1": 1, "-1": -1}.get(one, 1 if t["highway"] == "motorway" or t.get("junction") == "roundabout" else 0)
        ids = []
        for n, g in zip(e["nodes"], e["geometry"]):
            if g is None: ids.append(None); continue
            if n not in idx: idx[n] = len(pts); pts.append(xy(g["lat"], g["lon"]))
            ids.append(idx[n])
        for a, b in zip(ids, ids[1:]):
            if a is None or b is None or a == b: continue
            m = math.dist(pts[a], pts[b])
            if one >= 0: rows.append((a, b, m, k))
            if one <= 0: rows.append((b, a, m, k))
    P = np.array(pts); E = np.array(rows)
    # nothing inside a base but its big roads and freeways
    mid = (P[E[:, 0].astype(int)] + P[E[:, 1].astype(int)]) / 2; gx, gy = twin.from_lonlat(f, mid[:, 0] / KX, mid[:, 1] / KY) if hasattr(twin, "from_lonlat") else locate(G, mid)
    ok = (gx >= 0) & (gy >= 0) & (gx < mil.shape[1]) & (gy < mil.shape[0]); inside = np.zeros(len(E), bool); inside[ok] = mil[gy[ok], gx[ok]]
    E = E[~(inside & (E[:, 3] >= 2))]
    n = len(P); A = coo_matrix((E[:, 2], (E[:, 0].astype(int), E[:, 1].astype(int))), shape=(n, n)).tocsr()
    lab = connected_components(A, directed=True, connection="strong")[1]; big = np.bincount(lab).argmax(); keep = lab == big; new = np.cumsum(keep) - 1
    E = E[keep[E[:, 0].astype(int)] & keep[E[:, 1].astype(int)]]; E[:, 0] = new[E[:, 0].astype(int)]; E[:, 1] = new[E[:, 1].astype(int)]
    return dict(P=P[keep], E=E)


def locate(G, pts):
    """The model's square (column, row) under each point, from the squares' own centers."""
    import twin
    ny, nx = G["pop"].shape; la, lo = twin.to_lonlat(G["f"], G["X"].ravel(), G["Y"].ravel())[::-1]
    d, i = cKDTree(np.c_[lo * KX, la * KY]).query(pts); i = np.where(d < 110, i, -1); return np.where(i >= 0, i % nx, -1), np.where(i >= 0, i // nx, -1)


def graph(S, weight):
    E = S["E"]; n = len(S["P"]); o = np.lexsort((weight, E[:, 1], E[:, 0])); a, b, w = E[o, 0].astype(int), E[o, 1].astype(int), weight[o]
    first = np.r_[True, (a[1:] != a[:-1]) | (b[1:] != b[:-1])]; return coo_matrix((w[first], (a[first], b[first])), shape=(n, n)).tocsr(), o[first]


def hops(agency="hrt"):
    """One agency's weekday hops between stops, 7 am to 7 pm: {(stop a, stop b): [seconds...]}, and the stops. "all": every agency's (Hampton Roads Transit, Williamsburg's and Suffolk's)."""
    c = json.load(open(os.path.join(DATA, "output/reach_whole/inplace_today.cfg.json")))
    if agency == "all":
        out, stops = {}, {}
        for a in c["feeds"]: p, s = hops(a); out.update({tuple(f"{a}:{x}" for x in k): v for k, v in p.items()}); stops.update({f"{a}:{k}": v for k, v in s.items()})
        return out, stops
    d = os.path.join(DATA, c["feeds"][agency]); rd = lambda f: csv.DictReader(open(f"{d}/{f}", encoding="utf-8-sig"))
    day = c["dates"]["weekday"].replace("-", ""); act = {r["service_id"] for r in rd("calendar.txt") if r["wednesday"] == "1" and r["start_date"] <= day <= r["end_date"]}
    for r in rd("calendar_dates.txt"):
        if r["date"] == day: (act.add if r["exception_type"] == "1" else act.discard)(r["service_id"])
    bus = {r["route_id"] for r in rd("routes.txt") if r["route_type"] == "3"}; trip = {r["trip_id"] for r in rd("trips.txt") if r["service_id"] in act and r["route_id"] in bus}
    stops = {r["stop_id"]: xy(float(r["stop_lat"]), float(r["stop_lon"])) for r in rd("stops.txt") if r.get("stop_lat")}; rows = defaultdict(list)
    for r in rd("stop_times.txt"):
        if r["trip_id"] in trip and r["arrival_time"]: h, m, s = map(int, r["departure_time"].split(":")); rows[r["trip_id"]].append((int(r["stop_sequence"]), r["stop_id"], h * 3600 + m * 60 + s))
    out = defaultdict(list)
    for x in rows.values():
        x.sort()
        if 7 * 3600 <= x[0][2] < 19 * 3600: out[tuple(q[1] for q in x)].append([q[2] for q in x])
    return out, stops


def speeds(S):
    """Each pattern's whole run (a hop's own times are rounded to the minute) against the meters of each kind of road under it."""
    pats, stops = hops(); E = S["E"]; on = np.unique(E[E[:, 3] > 0][:, 0].astype(int)); tree = cKDTree(S["P"][on]); A, back = graph(S, E[:, 2]); kind = {}
    for q in back: kind[(int(E[q, 0]), int(E[q, 1]))] = (E[q, 2], int(E[q, 3]))
    at = {s: int(on[tree.query(p)[1]]) for s, p in stops.items()}; need = defaultdict(set)
    for p in pats:
        for a, b in zip(p, p[1:]): need[at[a]].add(at[b])
    src = sorted(need); got = {}
    for i in range(0, len(src), 200):
        D, pre = dijkstra(A, indices=src[i:i + 200], return_predecessors=True, limit=40000)
        for r, a in enumerate(src[i:i + 200]):
            for b in need[a]:
                if not np.isfinite(D[r, b]): continue
                m = np.zeros(len(KINDS)); n = b
                while n != a: w, k = kind[(int(pre[r, n]), n)]; m[k] += w; n = int(pre[r, n])
                got[(a, b)] = m
    X, y, w = [], [], []
    for p, runs in pats.items():
        straight = sum(math.dist(stops[a], stops[b]) for a, b in zip(p, p[1:])); parts = [got.get((at[a], at[b])) for a, b in zip(p, p[1:]) if at[a] != at[b]]
        if any(q is None for q in parts) or not parts: continue
        m = sum(parts)
        if m.sum() > 1.6 * straight or straight < 2000: continue              # a path that wanders isn't the bus's
        X.append(m); y.append(np.mean([t[-1] - t[0] for t in runs])); w.append(len(runs))
    X, y, w = np.array(X), np.array(y), np.sqrt(np.array(w, float)); pace, _ = nnls(X * w[:, None], y * w); fit = X @ pace
    return dict(mph={k: round(2.23694 / p, 1) if p else None for k, p in zip(KINDS, pace)}, seconds_a_meter=dict(zip(KINDS, [round(float(p), 5) for p in pace])), patterns=len(y),
                miles_of_each={k: round(float(v) / 1609.34) for k, v in zip(KINDS, X.sum(0))}, r2=round(1 - float((w**2 * (y - fit)**2).sum() / (w**2 * (y - np.average(y, weights=w**2))**2).sum()), 3),
                typical_miss_percent=round(100 * float(np.median(abs(fit - y) / y)), 1))


if __name__ == "__main__":
    os.chdir(DATA); os.makedirs(os.path.dirname(CACHE), exist_ok=True); S = build(); pickle.dump(S, open(CACHE, "wb"))
    print(len(S["P"]), "points;", {k: round(S["E"][S["E"][:, 3] == i, 2].sum() / 1609) for i, k in enumerate(KINDS)}, "directional miles")
    v = speeds(S); v = dict(what="How fast HRT's buses go on each kind of road, weekdays 7 am to 7 pm, stops and lights included. See reach/streets.py.", **v); json.dump(v, open("output/bus_speeds.json", "w"), indent=1); print(json.dumps(v, indent=1))
