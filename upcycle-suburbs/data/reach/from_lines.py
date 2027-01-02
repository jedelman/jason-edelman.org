"""The published bus map back as a timetable, from the lines in output/redraw.json.

redraw.py's working files aren't kept in the repo, but every line of the finished map is, a little simplified for drawing. This lays each one back on the streets it ran
along, gives it its stops and speeds by redraw.py's own rules, and writes the timetable reach.py reads. So anyone can time a place on the map, or a line added to it,
without drawing the whole region again. "check" says how close the copy is to the original.

    python3 reach/from_lines.py feed today                 # from data/; the map for today's homes -> raw/whole/lines_today/
    python3 reach/from_lines.py feed centres               # the map with homes on the strip malls
    python3 reach/from_lines.py add today extra.json       # with more lines on top: [{"name": ..., "via": [[lon, lat], ...]}]; writes raw/whole/lines_today_extra/
"""
import os; os.environ["GROUND"] = "whole"
import collections, csv, glob, json, math, sys, time
import numpy as np
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.sparse import coo_matrix
from scipy.spatial import cKDTree
from shapely.geometry import LineString
HERE = os.path.dirname(os.path.abspath(__file__)); DATA = os.path.normpath(os.path.join(HERE, "..")); sys.path[:0] = [HERE, os.path.join(DATA, "scripts")]; os.chdir(DATA)
import streets as ST
KX, KY = ST.KX, ST.KY
EVERY, HOURS, LAYOVER, COST_H, GAP = 600, (6, 22), 1.288, 125.58, 350.0        # redraw.py's
PACE = np.array(list(json.load(open("output/bus_speeds.json"))["seconds_a_meter"].values())); HARBOR = ("961", "964", "966", "967", "972")
FEEDS = dict(hrt="raw/gtfs/feed", wata="raw/gtfs/wata", suffolk="raw/gtfs/suffolk")


OPEN = {264936742, 957696771, 1289314586, 1289314587}                      # Smithfield's Church Street bridge, mapped one-way "during construction work": a line has to outlast that


def dollars(sec): return max(2 * sec * LAYOVER, math.ceil(2.2 * sec / EVERY) * EVERY) / EVERY * (HOURS[1] - HOURS[0]) * 365 * COST_H


def graph():
    """streets.py's graph, without the step that needs the region's grid (it leaves out the small streets inside bases, which no line here uses)."""
    ways = {}
    for p in glob.glob("raw/whole/osm/*.json"):
        for e in json.load(open(p))["elements"]:
            t = e.get("tags", {})
            if t.get("highway") in ST.KIND and t.get("access") not in ("private", "no", "military") and t.get("bus") != "no": ways[e["id"]] = e
    idx, pts, rows = {}, [], []
    for e in ways.values():
        t = e["tags"]; k = ST.KINDS.index(ST.KIND[t["highway"]]); one = {"yes": 1, "true": 1, "1": 1, "-1": -1}.get(t.get("oneway"), 1 if t["highway"] == "motorway" or t.get("junction") == "roundabout" else 0); ids = []
        if e["id"] in OPEN: one = 0
        for n, g in zip(e["nodes"], e["geometry"]):
            if n not in idx: idx[n] = len(pts); pts.append(ST.xy(g["lat"], g["lon"]))
            ids.append(idx[n])
        for a, b in zip(ids, ids[1:]):
            if a == b: continue
            m = math.dist(pts[a], pts[b])
            if one >= 0: rows.append((a, b, m, k))
            if one <= 0: rows.append((b, a, m, k))
    P, E = np.array(pts), np.array(rows); n = len(P); A = coo_matrix((E[:, 2], (E[:, 0].astype(int), E[:, 1].astype(int))), shape=(n, n)).tocsr(); lab = connected_components(A, directed=True, connection="strong")[1]
    keep = lab == np.bincount(lab).argmax(); new = np.cumsum(keep) - 1; E = E[keep[E[:, 0].astype(int)] & keep[E[:, 1].astype(int)]]; E[:, 0] = new[E[:, 0].astype(int)]; E[:, 1] = new[E[:, 1].astype(int)]
    return P[keep], E


class Streets:
    def __init__(s):
        s.P, s.E = graph(); k = s.E[:, 3].astype(int); s.W, _ = ST.graph(dict(P=s.P, E=s.E), np.maximum(s.E[:, 2], .1) * PACE[k]); s.kind = {}; s.len = {}
        
        for a, b, m, q in s.E:                                            # either way along a street: when two lines were joined, one of them was turned around
            for q0 in ((int(a), int(b)), (int(b), int(a))): s.kind[q0] = min(s.kind.get(q0, 9), int(q)); s.len[q0] = min(s.len.get(q0, 1e9), m)
        s.tree = cKDTree(s.P); s.coo = s.W.maximum(s.W.T).tocoo(); s.mid = (s.P[s.coo.row] + s.P[s.coo.col]) / 2

    def along(s, xy, loose=60.0):
        """The streets under a drawn line: the quickest way from one end to the other that pays dearly for leaving it."""
        L = LineString(xy); lo, hi = np.min(xy, 0) - 400, np.max(xy, 0) + 400; near = np.flatnonzero((s.P >= lo).all(1) & (s.P <= hi).all(1)); new = np.full(len(s.P), -1); new[near] = np.arange(len(near)); on = (new[s.coo.row] >= 0) & (new[s.coo.col] >= 0)
        r, c, w, mid = s.coo.row[on], s.coo.col[on], s.coo.data[on], s.mid[on]; import shapely; off = shapely.distance(shapely.points(mid), L); G = coo_matrix((w * (1 + np.maximum(off - 15, 0) / 5), (new[r], new[c])), shape=(len(near),) * 2).tocsr(); t = cKDTree(s.P[near])
        V = [t.query(p, k=min(6, len(near)), distance_upper_bound=40) for p in xy]; V = [[int(i) for d, i in zip(*v) if np.isfinite(d)] or [int(t.query(p)[1])] for v, p in zip(V, xy)]; cost = {i: (float(np.hypot(*(s.P[near[i]] - xy[0]))) * 1.0, None) for i in V[0]}; back = []
        for n in range(1, len(V)):                                        # corner to corner, keeping the best way to each candidate for the corner
            src = list(cost); D, pre = dijkstra(G, indices=src, return_predecessors=True, limit=40000); nxt = {}
            for j in V[n]:
                i = min(range(len(src)), key=lambda i: cost[src[i]][0] + D[i, j]); d = cost[src[i]][0] + D[i, j]
                if np.isfinite(d): nxt[j] = (d + float(np.hypot(*(s.P[near[j]] - xy[n]))) * 1.0, src[i])
            if not nxt: return None
            back.append((nxt, dict(zip(src, pre)))); cost = nxt
        j = min(cost, key=lambda j: cost[j][0]); path = [j]
        for nxt, pre in back[::-1]:
            i = nxt[j][1]; seg = [j]
            while seg[-1] != i: seg.append(int(pre[i][seg[-1]]))
            path += seg[1:]; j = i
        return near[np.array(path[::-1])]

    def drive(s, xy):
        """The quickest way through these corners, for a line somebody is trying out. Each corner is the nearest one on a main street, not on a side street or a freeway."""
        main = np.unique([a for a, k in s.kind.items() if 0 < k < len(ST.KINDS) - 1]); t = cKDTree(s.P[main]); n = [int(main[t.query(p)[1]]) for p in xy]; path = [n[0]]
        for a, b in zip(n, n[1:]):
            pre = dijkstra(s.W, indices=a, return_predecessors=True, limit=7200)[1]; seg = [b]
            while seg[-1] != a: seg.append(int(pre[seg[-1]]))
            path += seg[::-1][1:]
        return np.array(path)

    def trial(s, q):
        """A line in legs: {"via": corners} stops and drives like the rest of the map; with "seconds_a_meter" it runs straight through at that pace, as an express does."""
        ls = []
        for leg in q.get("legs") or [q]:
            l = s.line(s.drive(np.array([ST.xy(la, lo) for lo, la in leg["via"]])), q["name"]); pace = leg.get("seconds_a_meter")
            if pace: l["t"] = np.array([0, l["miles"] * 1609.34 * pace]); l["xy"] = l["xy"][[0, -1]]
            ls.append(l)
        t, out = 0.0, dict(name=q["name"], xy=ls[0]["xy"][:1], t=np.zeros(1), path=ls[0]["path"][:1], miles=sum(l["miles"] for l in ls))
        for l in ls: out["xy"] = np.r_[out["xy"], l["xy"][1:]]; out["t"] = np.r_[out["t"], t + l["t"][1:]]; out["path"] = np.r_[out["path"], l["path"][1:]]; t += l["t"][-1]
        out["cost"] = dollars(t); return out

    def line(s, p, name="new"):
        """redraw.py's to_line: a stop every 350 meters or so, none on a freeway, at the speed the region's buses make on each kind of road."""
        p = p[np.r_[True, np.diff(p) != 0]]; k = np.array([s.kind[(int(a), int(b))] for a, b in zip(p, p[1:])]); m = np.array([s.len[(int(a), int(b))] for a, b in zip(p, p[1:])]); t = np.r_[0, np.cumsum(m * PACE[k])]; pick, run = [0], 0.0
        for i in range(1, len(p) - 1):
            run += m[i - 1]
            if run >= GAP and k[i - 1] > 0 and k[i] > 0: pick.append(i); run = 0
        pick = pick[:-1] + [len(p) - 1] if run < GAP / 2 and len(pick) > 1 else pick + [len(p) - 1]; return dict(name=name, xy=s.P[p[pick]], t=t[pick], path=s.P[p], cost=dollars(t[-1]), miles=m.sum() / 1609.34)


def kept():
    """Today's own weekday routes, as redraw.py offers them to the new map: each pattern's stops, and its median times between 7 am and 7 pm."""
    out = []
    for d in FEEDS.values():
        rd = lambda f: csv.DictReader(open(f"{d}/{f}", encoding="utf-8-sig")); act = {r["service_id"] for r in rd("calendar.txt") if r["wednesday"] == "1" and r["start_date"] <= "20261209" <= r["end_date"]}
        for r in rd("calendar_dates.txt"):
            if r["date"] == "20261209": (act.add if r["exception_type"] == "1" else act.discard)(r["service_id"])
        bus = {r["route_id"] for r in rd("routes.txt") if r["route_type"] == "3"}; trip = {r["trip_id"] for r in rd("trips.txt") if r["service_id"] in act and r["route_id"] in bus}; at = {r["stop_id"]: ST.xy(float(r["stop_lat"]), float(r["stop_lon"])) for r in rd("stops.txt") if r.get("stop_lat")}; rows = collections.defaultdict(list); pat = collections.defaultdict(list)
        for r in rd("stop_times.txt"):
            if r["trip_id"] in trip and r["arrival_time"]: h, m, s = map(int, r["departure_time"].split(":")); rows[r["trip_id"]].append((int(r["stop_sequence"]), r["stop_id"], h * 3600 + m * 60 + s))
        for x in rows.values():
            x.sort()
            if 7 * 3600 <= x[0][2] < 19 * 3600: pat[tuple(q[1] for q in x)].append([q[2] - x[0][2] for q in x])
        for p, runs in pat.items():
            xy = np.array([at[i] for i in p]); t = np.median(np.array(runs, float), 0)
            if len(p) > 1 and t[-1] > 0: out.append(dict(name="a route of today's", xy=xy, t=t, path=xy, cost=dollars(t[-1]), miles=np.hypot(*np.diff(xy, axis=0).T).sum() / 1609.34))
    return out


def fixed():
    """The Tide and the ferry, from today's timetable."""
    rd = lambda f: csv.DictReader(open(f"{FEEDS['hrt']}/{f}", encoding="utf-8-sig")); kind = {r["route_id"]: r["route_type"] for r in rd("routes.txt") if r["route_type"] != "3"}; trip = {r["trip_id"]: r["route_id"] for r in rd("trips.txt") if r["route_id"] in kind}
    at = {r["stop_id"]: ST.xy(float(r["stop_lat"]), float(r["stop_lon"])) for r in rd("stops.txt") if r.get("stop_lat")}; rows = collections.defaultdict(list)
    for r in rd("stop_times.txt"):
        if r["trip_id"] in trip and r["arrival_time"]: h, m, s = map(int, r["departure_time"].split(":")); rows[r["trip_id"]].append((int(r["stop_sequence"]), r["stop_id"], h * 3600 + m * 60 + s))
    best = {}
    for q, x in rows.items():
        x.sort(); k = trip[q]
        if k not in best or len(x) > len(best[k]): best[k] = x
    return [dict(name="rail or ferry", xy=np.array([at[q[1]] for q in x]), t=np.array([q[2] - x[0][2] for q in x], float), path=np.array([at[q[1]] for q in x]), cost=dollars(x[-1][2] - x[0][2]), miles=0) for x in best.values()]


def harbor(d="raw/whole/harbor"):
    """Today's buses across the harbor, which stay as they are on top of the new map."""
    src = FEEDS["hrt"] + "/"; os.makedirs(d, exist_ok=True); rows = lambda f: list(csv.DictReader(open(src + f, encoding="utf-8-sig")))
    def put(f, r): w = csv.DictWriter(open(f"{d}/{f}", "w", newline=""), r[0]); w.writeheader(); w.writerows(r)
    ours = {r["route_id"] for r in rows("routes.txt") if r["route_short_name"] in HARBOR}; trips = [r for r in rows("trips.txt") if r["route_id"] in ours]; on = {r["trip_id"] for r in trips}; times = [r for r in rows("stop_times.txt") if r["trip_id"] in on]; at = {r["stop_id"] for r in times}
    put("trips.txt", trips); put("stop_times.txt", times); put("stops.txt", [r for r in rows("stops.txt") if r["stop_id"] in at]); put("calendar.txt", rows("calendar.txt")); put("calendar_dates.txt", rows("calendar_dates.txt")); return d


def write(lines, d, seed=1):
    """redraw.py's feed(): every line every ten minutes, both ways, 6 am to 10 pm, each starting at its own moment."""
    os.makedirs(d, exist_ok=True); rng = np.random.default_rng(seed); hms = lambda s: f"{int(s) // 3600:02d}:{int(s) // 60 % 60:02d}:{int(s) % 60:02d}"; trips, times, stops = [], [], []
    for i, l in enumerate(lines):
        stops += [(f"{i}_{j}", l["name"], x[1] / KY, x[0] / KX) for j, x in enumerate(l["xy"])]
        for way in (0, 1):
            t = l["t"] if not way else l["t"][-1] - l["t"][::-1]; ids = [f"{i}_{j}" for j in range(len(t))][::-1 if way else 1]; o = int(rng.integers(EVERY))
            for k, t0 in enumerate(range(HOURS[0] * 3600 + o, HOURS[1] * 3600, EVERY)): trips.append((i, "all", f"{i}.{way}.{k}")); times += [(f"{i}.{way}.{k}", hms(t0 + v), hms(t0 + v), s, n + 1) for n, (s, v) in enumerate(zip(ids, t))]
    w = lambda f, head, rows: csv.writer(open(f"{d}/{f}.txt", "w", newline="")).writerows([head, *rows])
    w("stops", ["stop_id", "stop_name", "stop_lat", "stop_lon"], stops); w("trips", ["route_id", "service_id", "trip_id"], trips); w("stop_times", ["trip_id", "arrival_time", "departure_time", "stop_id", "stop_sequence"], times)
    w("calendar", ["service_id", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "start_date", "end_date"], [("all", *"1111111", "20260101", "20271231")]); return d


if __name__ == "__main__":
    t0 = time.time(); level = sys.argv[2]
    if sys.argv[1] == "add":                                              # only the extra lines, onto a map already laid
        import pickle; S = Streets(); out = pickle.load(open(f"raw/whole/lines_{level}.pkl", "rb")); more = [S.trial(q) for q in json.load(open(sys.argv[3]))]; tag = sys.argv[4] if len(sys.argv) > 4 else "extra"
        for l in more: print(l["name"], f"{l['miles']:.1f} miles, {l['t'][-1] / 60:.0f} minutes one way, {len(l['xy'])} stops, {math.ceil(2.2 * l['t'][-1] / EVERY)} buses, ${l['cost'] / 1e6:.2f}M a year")
        write(out + more, f"raw/whole/lines_{level}_{tag}", int(os.environ.get("SEED", 1))); json.dump([dict(name=l["name"], miles=round(l["miles"], 1), minutes=round(l["t"][-1] / 60), millions_a_year=round(l["cost"] / 1e6, 2), stops=[[round(x / KX, 5), round(y / KY, 5), round(float(t))] for (x, y), t in zip(l["xy"], l["t"])], path=[[round(x / KX, 5), round(y / KY, 5)] for x, y in l["path"]]) for l in more], open(f"raw/whole/lines_{level}_{tag}.json", "w")); sys.exit()
    RD = json.load(open("output/redraw.json")); drawn = [np.array(l) * [KX, KY] for l in RD["lines" if level == "today" else "lines_with_homes"]]; S = Streets(); print("streets", len(S.P), round(time.time() - t0), "s", flush=True)
    rails = fixed(); out = []; lost = []; old = [(q, [[round(x / KX, 4), round(y / KY, 4)] for x, y in LineString(q["xy"]).simplify(25).coords]) for q in kept()]; old = [(q, np.array(v) * [KX, KY]) for q, v in old]
    for i, xy in enumerate(drawn):
        r = next((q for q in rails if np.hypot(*(q["xy"][0] - xy[0])) < 60 and np.hypot(*(q["xy"][-1] - xy[-1])) < 60), None)
        if r is not None: out.append(r); continue
        r = next((q for q, v in old if len(v) == len(xy) and (np.hypot(*(v - xy).T) < 12).all()), None)
        if r is not None: out.append(r); continue
        p = S.along(xy)
        if p is None: lost.append(i); continue
        l = S.line(p); far = max(0, LineString(l["path"]).hausdorff_distance(LineString(xy))); l["off"] = far; out.append(l)
    import pickle; pickle.dump(out, open(f"raw/whole/lines_{level}.pkl", "wb")); cost = sum(l["cost"] for l in out) / 1e6; net = RD["network" if level == "today" else "network_with_homes"]
    print(f"{len(out)} lines of {len(drawn)}, ${cost:.1f}M a year (the original: ${net['millions_a_year']}M), {sum(math.ceil(2.2 * l['t'][-1] / EVERY) for l in out)} buses ({net['buses_out']}), middle length {np.median([l['miles'] for l in out if l['miles']]):.2f} miles ({net['median_miles']}); more than 60 m off the drawing somewhere: {sum(l.get('off', 0) > 60 for l in out)}; lost {lost}; {sum(l['name'].startswith('a route') for l in out)} are today's own; {time.time() - t0:.0f} s", flush=True)
    write(out, f"raw/whole/lines_{level}"); harbor()
