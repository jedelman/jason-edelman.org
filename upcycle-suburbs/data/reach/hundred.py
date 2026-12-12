"""Aim for 100: the Unsprawled layout (four floors) with a transit network and neighbourhoods drawn for it.

Jason (12-10), on seeing 50 in 100: "Wait, this whole thing only gets us to 50%? I thought we were aiming at 100", then
"Let's do 100. We can run an airport BRT or LR easily with the new layout".

reach/unsprawled.py changes only where people live: today's bus routes (run every 15 minutes), and needs on ground given
back moved to the nearest square of the new city. This script keeps that layout and today's routes at 15 minutes, and
adds four things, each a stated rule:

  1. A local grid. Buses along every other row and column of the new city's 400 m cells (800 m apart), with a stop at
     each cell's centre (400 m apart), and a row or column added wherever a cell would be more than 450 m from a stop.
     A line may cross orchard between cells (up to 1.6 km) and water only where it is under 600 m wide, as a bridge.
     Every 7.5 minutes, 5:30 to 23:30, every day, at 25 km/h between stops plus 20 s at each.
  2. Rapid lines (light rail or bus rapid transit). The new city's pieces (squares with people, joined across gaps
     of 200 m) each get one rapid node per PER_NODE people (at least one for a piece of 3,000 or more), at the centres
     of a people-weighted k-means; the Southside's travel hubs (Norfolk International Airport, the Amtrak station and
     the intercity bus station) are nodes too. Nodes up to LINK_KM apart may be joined, straight across orchard if
     need be (pieces still cut off join by the shortest link up to 10 km), each link costing its length plus 500 m so
     the network prefers few, straight corridors; the rapid network is the tree of shortest paths from every node to
     its nearest hub, with a stop every 1.2 km wherever a corridor runs through the city. With TREE=mst (the default)
     the corridors are the minimum spanning tree, plus a shortcut wherever a node's way to its nearest hub runs more
     than DETOUR times the straight line (plus 1 km). The airport line runs from the airport to the Amtrak station
     along the network's shortest corridor. Branches longer than THROUGH_KM run through to the hub; shorter ones end where they meet a
     longer line. Every RAPID['head'] seconds per line, 5:30 to 23:30, at 40 km/h between stops plus 30 s at each.
     Any piece of the local grid with no rapid stop within 400 m gets a feeder bus (local speed and frequency) to the
     nearest rapid stop it can reach.
  3. Complete neighbourhoods. A grocery and a pharmacy within a 20-minute walk of every 400 m cell (1.2 km as the crow
     flies, at reach.py's walking speed and detour), placed one at a time where each covers the most people still
     without one. After the first run, the same for any other need still short (library, clinic, congregation).
  4. Pocket parks. A one-hectare park on the 100 m square that covers the most people still more than a ten-minute walk
     (618 m) from a park or the country, one at a time until none are.

From data/:
    python3 -I reach/hundred.py prep 1          # network, groceries, pharmacies, pocket parks
    FREQ=900 python3 -I reach/reach.py output/reach_u/hundred.cfg.json output/reach_u/hundred15_p1.json 4
    python3 -I reach/hundred.py prep 2          # plus libraries, clinics, congregations where pass 1 left people short
    FREQ=900 python3 -I reach/reach.py output/reach_u/hundred.cfg.json output/reach_u/hundred15.json 4
    python3 -I reach/hundred.py score           # who's still short, and why

Rule 2b, many centres (MANY, on with LAYOUT=five, where unsprawl.py's rule 12 keeps each city's people in their own
city). Rule 2 was drawn for a layout that emptied the Peninsula: its hubs are the Southside's, and a line may not cross
more than 600 m of water. With every city keeping its own people that leaves Hampton, Newport News and Churchland with
rapid stops and no line. So: (a) the hubs are every airport with airline service, Amtrak station and intercity bus
station in the frame (the same list the travel need uses), not only the Southside's three; (b) a link between two
nodes may use one crossing where a bus or the Tide crosses water today (read from HRT's own route shapes, with the
hops between a bridge-tunnel's islands chained into one crossing), with a stop at each shore, as long as its two legs
over land come to LINK_KM or less; (c) the hubs are joined to each other along the network's shortest corridors
(the minimum spanning tree over the hubs), which is the airport line's rule made general. MANY=0 or 1 overrides.

Rule 2c, two ways across (TWO_WAYS, on with MANY; Jason, 12-11: "no one city should be able to keep us all car
dependent"). Rule 2b joins the Peninsula to the Southside over one crossing, so each city on that one way holds it
(scripts/veto.py). So: every bridge-tunnel among today's crossings (TUNNEL_KM of water or more: Interstate 664's and
Interstate 64's) is linked between the nearest stop or hub on each shore, whatever its land legs come to, the link is
kept in the network, and if no line runs on it a line is drawn over it from the nearest hub on one side to the
nearest on the other. TWO_WAYS=0 or 1 overrides.

LAYOUT=five runs the same four rules on the five-floor layout (unsprawl.py rules 8-10: a fifth of the city park, on
each neighbourhood's low ground). Its parks count as parks, so rule 4 only fills what they leave. Every file it reads
and writes carries "_five" (orig_five.json from reach/unsprawled.py prep; gtfs_hundred_five/, hundred_five.cfg.json,
hundred15_p1_five.json, hundred15_five.json).
"""
import csv
import json
import math
import os
import sys
from collections import defaultdict

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.normpath(os.path.join(HERE, ".."))
sys.path.insert(0, os.path.join(DATA, "scripts"))
OUT = os.path.join(DATA, "output", "reach_u")
LAYOUT = os.environ.get("LAYOUT") or "unsprawled"            # "unsprawled" (four floors) or "five"
SUF = "" if LAYOUT == "unsprawled" else "_" + LAYOUT
FEED = os.path.join(OUT, "gtfs_hundred" + SUF)
AGG = 4
WALK, CIRC = 1.34, 1.3
PLAY_M = 10 * 60 * WALK / CIRC
RULE = {'grocery': 20, 'pharmacy': 20, 'clinic': 45, 'library': 30, 'worship': 30, 'travel': 60}
JOBS = 25000
SPAN = (5 * 3600 + 1800, 23 * 3600 + 1800)
LOCAL = dict(head=int(os.environ.get("LOCAL_HEAD") or 450), kmh=25.0, dwell=20)
RAPID = dict(head=int(os.environ.get("RAPID_HEAD") or 300), kmh=40.0, dwell=30)
THROUGH_KM = float(os.environ.get("THROUGH_KM") or 1.6)
BRIDGE_KM = 0.6
LINK_KM = float(os.environ.get("LINK_KM") or 10.0)
PER_NODE = float(os.environ.get("PER_NODE") or 50000)
TREE = os.environ.get("TREE") or "mst"
DETOUR = float(os.environ.get("DETOUR") or 1.4)               # "mst": the shortest network that joins every node; "spt": shortest paths
HUB_NAMES = {"ORF": (36.894653, -76.199877), "Norfolk Amtrak": (36.84349, -76.276101),
             "Norfolk bus station": (36.854478, -76.287871)}
MANY = (os.environ.get("MANY") or ("1" if LAYOUT == "five" else "0")) == "1"      # rule 2b
AIRLINE = {"ORF", "PHF", "RIC", "BWI", "DCA", "IAD", "PHL"}                        # as reach.py
GTFS_TODAY = os.path.join(DATA, "raw", "gtfs", "feed")
ISLAND_KM = 1.5                                  # dry ground shorter than this between two wet hops is an island
TUNNEL_KM = 5.0                                  # rule 2c: a crossing this long is a bridge-tunnel
TWO_WAYS = (os.environ.get("TWO_WAYS") or ("1" if MANY else "0")) == "1"           # rule 2c


def frame_hubs(G):
    """Rule 2b (a): every travel destination in the frame that isn't within 1 km of a hub already listed."""
    D = json.load(open(os.path.join(OUT, f"dest_{LAYOUT}.json")))["travel"]
    out = dict(HUB_NAMES)
    for p in D:
        t = p.get("t", {})
        if t.get("aeroway") == "aerodrome" and t.get("iata") not in AIRLINE:
            continue
        x, y = G.km(p["lat"], p["lon"])
        cx, cy = G.twin.cell_of(np.array([x]), np.array([y]))
        if not (0 <= cx[0] < G.twin.NX and 0 <= cy[0] < G.twin.NY):
            continue                                            # off the frame
        if all(math.dist((x, y), G.km(*ll)) > 1.0 for ll in out.values()):
            out[p.get("name") or f"hub{len(out)}"] = (p["lat"], p["lon"])
    return out


def crossings(G):
    """Rule 2b (b): where a bus or the Tide crosses water today: [(shore a, shore b, km along the route)].

    Each HRT shape is walked at 50 m; a run of open water opens a crossing at the last dry point and closes it at the
    first dry point after, unless the dry ground that follows is shorter than ISLAND_KM and more water comes after it
    (a bridge-tunnel's island), in which case the crossing carries on. Crossings whose ends match within 500 m are one.
    """
    rt = {r["route_id"]: r["route_type"] for r in csv.DictReader(open(os.path.join(GTFS_TODAY, "routes.txt")))}
    use = set()
    for t in csv.DictReader(open(os.path.join(GTFS_TODAY, "trips.txt"))):
        if rt.get(t["route_id"]) in ("0", "3"):
            use.add(t["shape_id"])
    pts = defaultdict(list)
    for r in csv.DictReader(open(os.path.join(GTFS_TODAY, "shapes.txt"))):
        if r["shape_id"] in use:
            pts[r["shape_id"]].append((int(r["shape_pt_sequence"]), float(r["shape_pt_lat"]), float(r["shape_pt_lon"])))
    found = []
    for sid, ps in pts.items():
        ps.sort()
        xy = [G.km(la, lo) for _, la, lo in ps]
        walk = [(xy[0], 0.0)]                                   # (point, km from the start), every 50 m
        for a, b in zip(xy, xy[1:]):
            L = math.dist(a, b)
            n = max(1, int(L / 0.05))
            for i in range(1, n + 1):
                walk.append(((a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n), walk[-1][1] + L / n))
        q = np.array([w[0] for w in walk])
        cx, cy = G.twin.cell_of(q[:, 0], q[:, 1])
        ok = (cx >= 0) & (cx < G.twin.NX) & (cy >= 0) & (cy < G.twin.NY)
        wet = np.zeros(len(walk), bool)
        wet[ok] = G.W[cy[ok], cx[ok]]
        runs, i = [], 0                                         # wet runs as (first wet index, last wet index)
        while i < len(walk):
            if wet[i]:
                j = i
                while j + 1 < len(walk) and wet[j + 1]:
                    j += 1
                runs.append((i, j))
                i = j + 1
            else:
                i += 1
        k = 0
        while k < len(runs):
            i0, j0 = runs[k]
            while k + 1 < len(runs) and walk[runs[k + 1][0]][1] - walk[j0][1] < ISLAND_KM:
                k += 1
                j0 = runs[k][1]
            k += 1
            if i0 == 0 or j0 + 1 >= len(walk) or not (ok[i0 - 1] and ok[j0 + 1]):
                continue                                        # starts or ends in water, or off the frame
            km = walk[j0 + 1][1] - walk[i0 - 1][1]
            if km >= 0.15:
                found.append((walk[i0 - 1][0], walk[j0 + 1][0], km))
    out = []
    for a, b, km in sorted(found, key=lambda c: c[2]):
        if not any((math.dist(a, u) < 0.5 and math.dist(b, v) < 0.5) or (math.dist(a, v) < 0.5 and math.dist(b, u) < 0.5)
                   for u, v, _ in out):
            out.append((a, b, km))
    return out


def tunnel_ends(G, P, XS):
    """Rule 2c: for each bridge-tunnel among today's crossings, the nearest stop or hub to each shore that can be
    reached over land: [(a, b, km in all, shore by a, shore by b)] with a < b."""
    out = []
    for u, v, km in XS:
        if km < TUNNEL_KM:
            continue
        ends = []
        for s in (u, v):
            near = sorted((math.dist(P[i], s), i) for i in range(len(P)))
            ends.append(next(((d, i) for d, i in near if G.crossable(P[i], s)), None))
        if None in ends or ends[0][1] == ends[1][1]:
            continue
        (d1, a), (d2, b) = ends
        s, t = u, v
        if a > b:
            a, b, d1, d2, s, t = b, a, d2, d1, v, u
        out.append((a, b, d1 + km + d2, s, t))
    return out


def walk_r(minutes):
    return minutes * 60 * WALK / CIRC / 1000 * 0.97        # km as the crow flies, with a little margin


def load():
    import unsprawl as U
    import twin
    from scipy.ndimage import label
    H, B = U.load_all()
    new, nc, chosen, info, Jn = U.transform(H, B, k=U.FLOORS_K, park_share=U.PARK_SHARE if LAYOUT == "five" else 0.0)
    f = H["f"]
    land = H["g"]["land"] >= 0.5
    water = (H["c"] == U.C["water"]) | ~land
    lab, _ = label(water)
    km2 = np.bincount(lab.ravel()) * twin.CELL_KM ** 2
    km2[0] = 0
    W = np.isin(lab, np.flatnonzero(km2 >= 1.0))
    return U, twin, H, new, nc, chosen, f, W


class Geo:
    def __init__(self, twin, f, W):
        self.twin, self.f, self.W = twin, f, W

    def km(self, lat, lon):
        x, y = self.twin.to_km(self.f, lon, lat)
        return float(x), float(y)

    def ll(self, x, y):
        lon, lat = self.twin.to_lonlat(self.f, x, y)
        return float(lat), float(lon)

    def crossable(self, a, b):
        """False if the straight line a-b crosses more than BRIDGE_KM of open water in one stretch."""
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        n = max(2, int(L / 0.05) + 1)
        xs = np.linspace(a[0], b[0], n)
        ys = np.linspace(a[1], b[1], n)
        cx, cy = self.twin.cell_of(xs, ys)
        ok = (cx >= 0) & (cx < self.twin.NX) & (cy >= 0) & (cy < self.twin.NY)
        wet = np.zeros(n, bool)
        wet[ok] = self.W[cy[ok], cx[ok]]
        run = best = 0
        for w in wet:
            run = run + 1 if w else 0
            best = max(best, run)
        return best * L / (n - 1) <= BRIDGE_KM


# ---------------------------------------------------------------- the network
def local_grid(G, X, Y, orig):
    """Lines along rows and columns of the 400 m cells: [[(x, y, key)...]]"""
    cells = {}
    for o in orig:
        ci, cj = map(int, o["id"].split("_"))
        sl = (slice(ci * AGG, ci * AGG + AGG), slice(cj * AGG, cj * AGG + AGG))
        cells[(ci, cj)] = (float(X[sl].mean()), float(Y[sl].mean()))

    def runs(axis, k):
        line = sorted((c for c in cells if c[axis] == k), key=lambda c: c[1 - axis])
        out, cur = [], []
        for c in line:
            if cur and (c[1 - axis] - cur[-1][1 - axis] > 4 or not G.crossable(cells[cur[-1]], cells[c])):
                out.append(cur)
                cur = []
            cur.append(c)
        if cur:
            out.append(cur)
        return out

    lines = []
    for axis in (0, 1):
        for k in sorted(set(c[axis] for c in cells)):
            if k % 2 == 0:
                lines += [r for r in runs(axis, k) if len(r) >= 2]

    def stops_of(ls):
        return {c for r in ls for c in r}

    # fill in: any cell more than 450 m from a stop gets its own row (then column) run
    for _ in range(3):
        st = stops_of(lines)
        P = np.array([cells[c] for c in st])
        added = 0
        for c, p in cells.items():
            if c in st:
                continue
            d = np.hypot(P[:, 0] - p[0], P[:, 1] - p[1]).min() if len(P) else 9
            if d > 0.45:
                for axis in (0, 1):
                    r = next(r for r in runs(axis, c[axis]) if c in r)
                    if len(r) >= 2:
                        lines.append(r)
                        added += 1
                        break
                else:
                    # a lone cell: join it to the nearest stop it can reach
                    near = sorted(st, key=lambda s: math.dist(cells[s], p))
                    for s in near[:5]:
                        if G.crossable(cells[s], p):
                            lines.append([c, s])
                            added += 1
                            break
                st = stops_of(lines)
                P = np.array([cells[c] for c in st])
        if not added:
            break
    return [[(*cells[c], f"L{c[0]}_{c[1]}") for c in r] for r in lines], cells


def rapid_tree(G, X, Y, pop):
    """Rapid stops (1.6 km squares with 2,000+ people, plus the hubs) and lines from the shortest-path tree."""
    import heapq
    from scipy.ndimage import binary_closing, label
    from scipy.cluster.vq import kmeans2
    lived = pop > 0
    lab, nlab = label(binary_closing(lived, structure=np.ones((3, 3), bool)) & True, structure=np.ones((3, 3), int))
    nodes = []                                      # (x, y, key, people)
    rng = np.random.default_rng(7)
    for L in range(1, nlab + 1):
        m = (lab == L) & lived
        n = float(pop[m].sum())
        if n < 3000:
            continue
        xs, ys, ws = X[m], Y[m], pop[m]
        k = max(1, int(round(n / PER_NODE)))
        if k == 1:
            cs = [(float((ws * xs).sum() / n), float((ws * ys).sum() / n))]
        else:
            # people-weighted k-means: resample squares by people, then cluster
            idx = rng.choice(len(xs), size=min(20000, 40 * len(xs)), p=ws / ws.sum())
            cen, _ = kmeans2(np.c_[xs[idx], ys[idx]], k, minit="++", seed=7)
            cs = [tuple(map(float, c)) for c in cen]
        for c in cs:
            nodes.append((c[0], c[1], f"R{len(nodes)}", n / len(cs)))
    hubs = []
    for name, (la, lo) in (frame_hubs(G) if MANY else HUB_NAMES).items():
        x, y = G.km(la, lo)
        hubs.append(len(nodes))
        nodes.append((x, y, "H" + name.replace(" ", "_"), 0.0))
    P = np.array([(a, b) for a, b, _, _ in nodes])
    n = len(nodes)
    adj = defaultdict(dict)

    XS = crossings(G) if MANY else []
    VIA, ELEN = {}, {}                              # (a, b) with a < b: the two shore points in order, and the km

    def elen(a, b):
        return ELEN.get((min(a, b), max(a, b)), math.dist(P[a], P[b]))

    def via(a, b, cap):
        """The shortest way from a to b over one of today's crossings, its land legs within cap: (km, shore, shore)."""
        best = None
        for u, v, km in XS:
            for s, t in ((u, v), (v, u)):
                d1, d2 = math.dist(P[a], s), math.dist(t, P[b])
                if d1 + d2 <= cap and (best is None or d1 + km + d2 < best[0]) \
                        and G.crossable(P[a], s) and G.crossable(t, P[b]):
                    best = (d1 + km + d2, s, t)
        return best

    def link(a, b, v=None):
        if v is not None:
            VIA[(a, b)] = (v[1], v[2])
            ELEN[(a, b)] = v[0]
        adj[a][b] = adj[b][a] = elen(a, b) + 0.5

    def allowed(a, b, cap):
        """True, a crossing, or None: may a and b (a < b) be joined, with at most cap km over land?"""
        if math.dist(P[a], P[b]) <= cap and G.crossable(P[a], P[b]):
            return True
        return via(a, b, cap) if XS else None

    for a in range(n):
        for b in range(a + 1, n):
            ok = allowed(a, b, LINK_KM)
            if ok:
                link(a, b, None if ok is True else ok)

    # join pieces that would be cut off: shortest feasible link up to 5 km, Kruskal-style
    def comps():
        seen, out = {}, []
        for s in range(n):
            if s in seen:
                continue
            stack, comp = [s], []
            seen[s] = len(out)
            while stack:
                u = stack.pop()
                comp.append(u)
                for v in adj[u]:
                    if v not in seen:
                        seen[v] = len(out)
                        stack.append(v)
            out.append(comp)
        return out, seen

    while True:
        cs, which = comps()
        if len(cs) == 1:
            break
        cand = []
        for a in range(n):
            for b in range(a + 1, n):
                if which[a] != which[b]:
                    d = math.dist(P[a], P[b])
                    if d <= 10.0 or XS:
                        cand.append((d, a, b))
        cand.sort()
        joined = False
        for d, a, b in cand:
            ok = allowed(a, b, 10.0)
            if ok:
                link(a, b, None if ok is True else ok)
                joined = True
                break
        if not joined:
            break

    # rule 2c, two ways across: every bridge-tunnel carries a rapid line, whatever the land legs
    FORCED = []
    if TWO_WAYS:
        for a, b, km, s, t in tunnel_ends(G, P, XS):
            if (a, b) not in VIA:
                link(a, b, (km, s, t))
            FORCED.append((a, b))

    if TREE == "mst":
        # the minimum spanning tree's links, then a shortcut wherever a node's way to its nearest hub runs more than
        # DETOUR times the straight line (plus 1 km): the link that shortens it most
        import heapq as hq
        full = adj
        edges = sorted((w, a, b) for a in full for b, w in full[a].items() if a < b)
        root = {}

        def fr(a):
            while root.setdefault(a, a) != a:
                root[a] = root[root[a]]
                a = root[a]
            return a
        keep = defaultdict(dict)
        for w, a, b in edges:
            if fr(a) != fr(b):
                root[fr(a)] = fr(b)
                keep[a][b] = keep[b][a] = w
        for a, b in FORCED:
            keep[a][b] = keep[b][a] = full[a][b]

        def sp(g):
            dd = {h: 0.0 for h in hubs}
            q = [(0.0, h) for h in hubs]
            while q:
                d0, u = hq.heappop(q)
                if d0 > dd.get(u, 1e9):
                    continue
                for v, w in g[u].items():
                    if d0 + w < dd.get(v, 1e9):
                        dd[v] = d0 + w
                        hq.heappush(q, (d0 + w, v))
            return dd
        straight = {v: min(math.dist(P[v], P[h]) for h in hubs) for v in range(n)}
        if XS:                                      # across water the straight line is no yardstick: use the full graph's way
            dfull = sp(full)
            straight = {v: max(straight[v], dfull.get(v, straight[v]) / DETOUR - 1.0) for v in range(n)}
        for _ in range(n):
            dd = sp(keep)
            worst = max((v for v in range(n) if v in dd and v not in hubs),
                        key=lambda v: dd[v] - (DETOUR * straight[v] + 1.0), default=None)
            if worst is None or dd[worst] <= DETOUR * straight[worst] + 1.0:
                break
            best = min(((w + dd.get(u, 1e9), u, w) for u, w in full[worst].items() if u not in keep[worst]), default=None)
            if best is None or best[0] >= dd[worst]:
                straight[worst] = 1e9                      # nothing helps; leave it
                continue
            keep[worst][best[1]] = keep[best[1]][worst] = best[2]
        adj = keep
    # shortest-path tree from the hubs
    dist = {h: 0.0 for h in hubs}
    par = {h: None for h in hubs}
    pq = [(0.0, h) for h in hubs]
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist.get(u, 1e9):
            continue
        for v, w in adj[u].items():
            if d + w < dist.get(v, 1e9):
                dist[v] = d + w
                par[v] = u
                heapq.heappush(pq, (d + w, v))
    kids = defaultdict(list)
    for v, p in par.items():
        if p is not None:
            kids[p].append(v)
    leaves = sorted((v for v in par if not kids[v] and v not in hubs), key=lambda v: -dist[v])
    from scipy.spatial import cKDTree
    city = cKDTree(np.c_[X[lived], Y[lived]])
    mids = {}

    def edge_stops(a, b):
        """Stops every 1.2 km along a-b where the corridor runs within 200 m of the city."""
        key = (min(a, b), max(a, b))
        if key not in mids:
            legs = [(tuple(P[key[0]]), tuple(P[key[1]]))]
            if key in VIA:                           # over one of today's crossings: a stop at each shore
                s, t = VIA[key]
                legs = [(tuple(P[key[0]]), s), (t, tuple(P[key[1]]))]
            pts, i = [], 0
            for li, (u, v) in enumerate(legs):
                k = int(math.dist(u, v) // 1.2)
                for j in range(1, k + 1):
                    i += 1
                    q = (u[0] + j / (k + 1) * (v[0] - u[0]), u[1] + j / (k + 1) * (v[1] - u[1]))
                    if city.query(q)[0] <= 0.2:
                        pts.append((q[0], q[1], f"R{key[0]}_{key[1]}_{i}"))
                if li == 0 and key in VIA:
                    pts += [(s[0], s[1], f"X{key[0]}_{key[1]}_a"), (t[0], t[1], f"X{key[0]}_{key[1]}_b")]
            mids[key] = pts
        pts = mids[key]
        return pts if a == key[0] else pts[::-1]

    covered = set()
    on_a_line = set()
    lines = []
    for leaf in leaves:
        path, u = [], leaf
        while u is not None:
            path.append(u)
            u = par[u]
        # stop at the first edge already in a line, unless this branch is long enough to run through
        cut = len(path)
        for k in range(len(path) - 1):
            if (path[k], path[k + 1]) in covered:
                cut = k + 1
                break
        branch = sum(elen(path[k], path[k + 1]) for k in range(cut - 1))
        use = path if branch >= THROUGH_KM else path[:cut]
        if len(use) < 2:
            continue
        for k in range(len(use) - 1):
            covered.add((use[k], use[k + 1]))
            on_a_line.add(frozenset((use[k], use[k + 1])))
        ln = [(*P[use[0]], nodes[use[0]][2])]
        for k in range(len(use) - 1):
            ln += edge_stops(use[k], use[k + 1]) + [(*P[use[k + 1]], nodes[use[k + 1]][2])]
        lines.append(ln)
    # the airport line: the airport to the Amtrak station, along the network's shortest corridor. With many centres
    # (rule 2b c) every hub is joined to the others the same way: the minimum spanning tree over the hubs.
    def from_hub(a):
        dd, pr = {a: 0.0}, {a: None}
        q = [(0.0, a)]
        while q:
            d0, u = heapq.heappop(q)
            if d0 > dd.get(u, 1e9):
                continue
            for v, w in adj[u].items():
                if d0 + w < dd.get(v, 1e9):
                    dd[v], pr[v] = d0 + w, u
                    heapq.heappush(q, (d0 + w, v))
        return dd, pr

    pairs = [(hubs[0], hubs[1])]
    if MANY:
        way = {h: from_hub(h) for h in hubs}
        cand = sorted((way[a][0][b], a, b) for i, a in enumerate(hubs) for b in hubs[i + 1:] if b in way[a][0])
        seen = {h: h for h in hubs}

        def top(h):
            while seen[h] != h:
                h = seen[h]
            return h
        pairs = []
        for _, a, b in cand:
            if top(a) != top(b):
                seen[top(a)] = top(b)
                pairs.append((a, b))
    for a, b in pairs:
        dd, pr = from_hub(a)
        if b in pr:
            use, u = [], b
            while u is not None:
                use.append(u)
                u = pr[u]
            use = use[::-1]
            ln = [(*P[use[0]], nodes[use[0]][2])]
            for k in range(len(use) - 1):
                ln += edge_stops(use[k], use[k + 1]) + [(*P[use[k + 1]], nodes[use[k + 1]][2])]
                on_a_line.add(frozenset((use[k], use[k + 1])))
            lines.append(ln)

    # rule 2c: a bridge-tunnel no line runs on yet gets its own, from the nearest hub on one side to the nearest on
    # the other, each found along the network without the tunnel itself
    def to_hub(x, ban):
        dd, pr = {x: 0.0}, {x: None}
        q = [(0.0, x)]
        while q:
            d0, u = heapq.heappop(q)
            if d0 > dd.get(u, 1e9):
                continue
            if u in hubs:
                out = []
                while u is not None:
                    out.append(u)
                    u = pr[u]
                return out[::-1]
            for v, w in adj[u].items():
                if {u, v} != ban and d0 + w < dd.get(v, 1e9):
                    dd[v], pr[v] = d0 + w, u
                    heapq.heappush(q, (d0 + w, v))
        return [x]

    for a, b in FORCED:
        if frozenset((a, b)) in on_a_line:
            continue
        use = to_hub(a, {a, b})[::-1] + to_hub(b, {a, b})
        ln = [(*P[use[0]], nodes[use[0]][2])]
        for k in range(len(use) - 1):
            ln += edge_stops(use[k], use[k + 1]) + [(*P[use[k + 1]], nodes[use[k + 1]][2])]
            on_a_line.add(frozenset((use[k], use[k + 1])))
        lines.append(ln)
    unreached = [nodes[v][2] for v in range(n) if v not in dist]
    return lines, nodes, unreached


def feeders(G, local, rapid):
    """A feeder from each piece of the local grid that has no rapid stop within 400 m to the nearest rapid stop."""
    RP = [(x, y, k) for ln in rapid for x, y, k in ln]
    par = {}

    def find(a):
        while par.setdefault(a, a) != a:
            par[a] = par[par[a]]
            a = par[a]
        return a
    pos = {}
    for ln in local:
        for x, y, k in ln:
            pos[k] = (x, y)
            par.setdefault(k, k)
        for a, b in zip(ln, ln[1:]):
            par[find(a[2])] = find(b[2])
    comp = defaultdict(list)
    for k in pos:
        comp[find(k)].append(k)
    out = []
    R = np.array([(x, y) for x, y, _ in RP])
    tied = []                                       # components that reach the rapid network: their stops count too
    loose = []
    for ks in comp.values():
        P = np.array([pos[k] for k in ks])
        d = np.hypot(P[:, None, 0] - R[None, :, 0], P[:, None, 1] - R[None, :, 1])
        (tied if d.min() <= 0.4 else loose).append(ks)
    targets = list(RP) + [(*pos[k], k) for ks in tied for k in ks]
    # nearest pieces first, so later ones can feed into earlier ones
    loose.sort(key=lambda ks: min(math.dist(pos[k], t[:2]) for k in ks for t in targets[:len(RP)]))
    for ks in loose:
        T = np.array([t[:2] for t in targets])
        P = np.array([pos[k] for k in ks])
        d = np.hypot(P[:, None, 0] - T[None, :, 0], P[:, None, 1] - T[None, :, 1])
        for flat in np.argsort(d, axis=None)[:400]:
            i, j = np.unravel_index(flat, d.shape)
            if G.crossable(P[i], T[j]):
                out.append([(*P[i], ks[i]), targets[j]])
                targets += [(*pos[k], k) for k in ks]
                break
    return out


def write_feed(G, local, rapid):
    os.makedirs(FEED, exist_ok=True)
    stops = {}
    for ln in local + rapid:
        for x, y, key in ln:
            stops[key] = G.ll(x, y)
    with open(os.path.join(FEED, "stops.txt"), "w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["stop_id", "stop_name", "stop_lat", "stop_lon"])
        for k, (la, lo) in stops.items():
            w.writerow([k, k, f"{la:.6f}", f"{lo:.6f}"])
    with open(os.path.join(FEED, "calendar.txt"), "w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["service_id", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
                    "start_date", "end_date"])
        w.writerow(["ALL", 1, 1, 1, 1, 1, 1, 1, "20260101", "20271231"])
    routes = []
    trips = open(os.path.join(FEED, "trips.txt"), "w", newline="")
    st = open(os.path.join(FEED, "stop_times.txt"), "w", newline="")
    tw, sw = csv.writer(trips), csv.writer(st)
    tw.writerow(["route_id", "service_id", "trip_id", "direction_id"])
    sw.writerow(["trip_id", "arrival_time", "departure_time", "stop_id", "stop_sequence"])

    def hms(t):
        t = int(round(t))
        return f"{t // 3600:02d}:{t % 3600 // 60:02d}:{t % 60:02d}"

    ntrip = 0
    for kind, lines, spec, detour in (("local", local, LOCAL, 1.15), ("rapid", rapid, RAPID, 1.15)):
        for li, ln in enumerate(lines):
            rid = f"{kind}{li}"
            km = sum(math.dist(ln[k][:2], ln[k + 1][:2]) for k in range(len(ln) - 1))
            routes.append((rid, kind, round(km * detour, 2), len(ln)))
            for d, seq in ((0, ln), (1, ln[::-1])):
                off = [0.0]
                for k in range(len(seq) - 1):
                    off.append(off[-1] + math.dist(seq[k][:2], seq[k + 1][:2]) * detour / spec["kmh"] * 3600 + spec["dwell"])
                for t0 in range(SPAN[0], SPAN[1] + 1, spec["head"]):
                    tid = f"{rid}_{d}_{t0}"
                    tw.writerow([rid, "ALL", tid, d])
                    for k, (x, y, key) in enumerate(seq):
                        sw.writerow([tid, hms(t0 + off[k]), hms(t0 + off[k]), key, k + 1])
                    ntrip += 1
    trips.close()
    st.close()
    with open(os.path.join(FEED, "routes.txt"), "w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["route_id", "route_short_name", "route_type", "km", "stops"])
        for rid, kind, km, ns in routes:
            w.writerow([rid, rid, 0 if kind == "rapid" else 3, km, ns])
    return dict(stops=len(stops), trips=ntrip, local_lines=len(local), rapid_lines=len(rapid),
                local_km=round(sum(r[2] for r in routes if r[1] == "local"), 1),
                rapid_km=round(sum(r[2] for r in routes if r[1] == "rapid"), 1))


# ---------------------------------------------------------------- neighbourhoods
def greedy_cover(pts, wts, sites, r, have):
    """Place sites (from `sites`) one at a time, each covering the most weight not yet within r km of a place."""
    from scipy.spatial import cKDTree
    pts = np.asarray(pts)
    cov = np.zeros(len(pts), bool)
    if len(have):
        d, _ = cKDTree(np.asarray(have)).query(pts)
        cov = d <= r
    tree = cKDTree(pts)
    reach = tree.query_ball_point(np.asarray(sites), r)
    placed = []
    w = np.asarray(wts, float)
    while not cov.all():
        gain = [w[[i for i in rs if not cov[i]]].sum() for rs in reach]
        k = int(np.argmax(gain))
        if gain[k] <= 0:
            break
        placed.append(k)
        cov[reach[k]] = True
    return placed, cov


def prep(pass_no=1):
    from scipy.ndimage import binary_opening, distance_transform_edt
    from scipy.spatial import cKDTree
    U, twin, H, new, nc, chosen, f, W = load()
    G = Geo(twin, f, W)
    X, Y = H["X"], H["Y"]
    orig = json.load(open(os.path.join(OUT, f"orig_{LAYOUT}.json")))
    D = json.load(open(os.path.join(OUT, f"dest_{LAYOUT}.json")))
    own = nc == U.C["park"]                                   # the city's own parks (five floors); none at four
    report = {}

    local, cells = local_grid(G, X, Y, orig)
    rapid, rnodes, unreached = rapid_tree(G, X, Y, new)
    feed = feeders(G, local, rapid)
    local = local + feed
    report["network"] = write_feed(G, local, rapid)
    report["network"]["unreached_rapid_stops"] = unreached
    report["network"]["feeders"] = len(feed)
    report["network"]["rapid_head_s"] = RAPID["head"]
    json.dump(dict(local=[[G.ll(x, y) for x, y, _ in ln] for ln in local],
                   rapid=[[G.ll(x, y) for x, y, _ in ln] for ln in rapid]), open(os.path.join(OUT, f"hundred_lines{SUF}.json"), "w"))

    # complete neighbourhoods: grocery and pharmacy within a 20-minute walk of every cell
    O = np.array([G.km(o["lat"], o["lon"]) for o in orig])
    w = [o["pop"] for o in orig]
    kinds = ["grocery", "pharmacy"]
    short = {}
    if pass_no >= 2:
        R = json.load(open(os.path.join(OUT, f"hundred15_p1{SUF}.json")))["bg"]
        byid = {o["id"]: o for o in R}
        for k in ("library", "clinic", "worship"):
            s = [byid[o["id"]][k] > RULE[k] for o in orig]
            if any(s):
                kinds.append(k)
                short[k] = s
    placed = {}
    for k in kinds:
        have = [G.km(p["lat"], p["lon"]) for p in D[k]]
        r = walk_r(RULE[k])
        ww = [wi if (k not in short or short[k][i]) else 0 for i, wi in enumerate(w)]
        idx, cov = greedy_cover(O, ww, O, r, have if k not in short else [])
        placed[k] = len(idx)
        for i in idx:
            D[k] = D[k] + [dict(lat=orig[i]["lat"], lon=orig[i]["lon"], t={"name": f"new {k}"}, added=True)]
    report["places_added"] = placed

    # pocket parks: the 100 m squares with people more than ten minutes' walk from a park or the country
    keep = np.isin(H["c"], [U.C["military"], U.C["industrial"]])
    wide = binary_opening((H["g"]["land"] >= 0.5) & ~keep & ~(chosen | own), structure=U.disc(U.WIDE_R_CELLS))
    near_country = distance_transform_edt(~wide) * twin.CELL_KM * 1000 <= PLAY_M
    parks = np.array([G.km(la, lo) for p in D["park"] for la, lo in p["pts"]])
    d, _ = cKDTree(parks).query(H["pts"])
    near_park = (d * 1000 <= PLAY_M).reshape(X.shape)
    if own.any():
        near_park = near_park | (np.maximum(distance_transform_edt(~own) * 100 - 50, 0) <= PLAY_M)
    lived = new > 0
    need = lived & ~(near_park | near_country)
    ii = np.flatnonzero(need.ravel())
    P = H["pts"]
    idx, cov = greedy_cover(P[ii], new.ravel()[ii], P[ii], PLAY_M / 1000, [])
    pk = ii[idx]
    report["pocket_parks"] = dict(n=len(pk), hectares=len(pk), people_on_them=round(float(new.ravel()[pk].sum())),
                                  people_short_before=round(float(new[need].sum())))
    for i in pk:
        la, lo = G.ll(*P[i])
        D["park"] = D["park"] + [dict(pts=[[la, lo]], added=True)]
    if len(pk):
        d2, _ = cKDTree(P[pk]).query(P)
        near_park = near_park | (d2 * 1000 <= PLAY_M).reshape(X.shape)
    play = near_park | near_country
    for o in orig:
        ci, cj = map(int, o["id"].split("_"))
        sl = (slice(ci * AGG, ci * AGG + AGG), slice(cj * AGG, cj * AGG + AGG))
        pp = new[sl]
        o["play"] = round(float((pp * play[sl]).sum() / pp.sum()), 4) if pp.sum() > 0 else 1.0

    json.dump(orig, open(os.path.join(OUT, f"orig_hundred{SUF}.json"), "w"))
    json.dump(D, open(os.path.join(OUT, f"dest_hundred{SUF}.json"), "w"))
    cfg = json.load(open(os.path.join(OUT, f"{LAYOUT}.cfg.json")))
    rel = lambda q: os.path.relpath(q, DATA)
    cfg.update(name="Hampton Roads, aim for 100" + SUF.replace("_", ", "), feeds={"hrt": cfg["feeds"]["hrt"], "new": rel(FEED)},
               origins=rel(os.path.join(OUT, f"orig_hundred{SUF}.json")), dest=rel(os.path.join(OUT, f"dest_hundred{SUF}.json")))
    json.dump(cfg, open(os.path.join(OUT, f"hundred{SUF}.cfg.json"), "w"))
    json.dump(report, open(os.path.join(OUT, f"hundred_prep{pass_no}{SUF}.json"), "w"), indent=1)
    print(json.dumps(report, indent=1))


def fails(o):
    f = [k for k, v in RULE.items() if o[k] > v]
    if o["j45"] < JOBS:
        f.append("work")
    return f


def score(path=os.path.join(OUT, f"hundred15{SUF}.json")):
    R = json.load(open(path))["bg"]
    tot = sum(o["pop"] for o in R)
    met = sum(o["pop"] * o["play"] for o in R if not fails(o)) / tot
    need = {k: sum(o["pop"] for o in R if o[k] <= v) / tot for k, v in RULE.items()}
    need["work"] = sum(o["pop"] for o in R if o["j45"] >= JOBS) / tot
    need["park"] = sum(o["pop"] * o["play"] for o in R) / tot
    no_travel = sum(o["pop"] * o["play"] for o in R if not [k for k in fails(o) if k != "travel"]) / tot
    left = defaultdict(float)
    for o in R:
        fl = fails(o)
        for share, fl2 in ((o["play"], fl), (1 - o["play"], fl + ["park"])):
            if fl2:
                left["+".join(sorted(fl2))] += o["pop"] * share
    xs = sorted((o["j45"], o["pop"]) for o in R)
    c = 0
    for x, p in xs:
        c += p
        if c >= tot / 2:
            med = x
            break
    # who's still short: on the bases (the model leaves military land alone) or off them
    mil_share = {}
    try:
        U, twin, H, new, nc, chosen, f, W = load()
        mil = H["c"] == U.C["military"]
        for o in R:
            ci, cj = map(int, o["id"].split("_"))
            sl = (slice(ci * AGG, ci * AGG + AGG), slice(cj * AGG, cj * AGG + AGG))
            pp = new[sl]
            mil_share[o["id"]] = float((pp * mil[sl]).sum() / pp.sum()) if pp.sum() > 0 else 0.0
        base_people = float(new[mil].sum())
    except Exception:
        base_people = None
    short = [(o, o["pop"] * (1 - o["play"]) if not fails(o) else o["pop"]) for o in R]
    on_base = sum(p * mil_share.get(o["id"], 0) for o, p in short if p > 0)
    off_base = sum(p * (1 - mil_share.get(o["id"], 0)) for o, p in short if p > 0)
    out = dict(people=round(tot), all=round(met, 4), all_but_travel=round(no_travel, 4),
               short_on_bases=round(on_base), short_off_bases=round(off_base),
               off_bases_all=round(1 - off_base / (tot - (base_people or 0)), 4) if base_people else None,
               people_on_bases=round(base_people) if base_people else None,
               need={k: round(v, 4) for k, v in need.items()},
               left={k: round(v / tot, 4) for k, v in sorted(left.items(), key=lambda kv: -kv[1]) if v / tot >= 0.0005},
               jobs45_median=med,
               worst={k: round(max(o[k] for o in R), 1) for k in RULE})
    print(json.dumps(out, indent=1))
    return out


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "prep"
    if cmd == "prep":
        prep(int(sys.argv[2]) if len(sys.argv) > 2 else 1)
    else:
        score(*(sys.argv[2:3]))
