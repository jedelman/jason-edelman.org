"""If nobody had ever drawn a bus map here: lines laid one at a time, each where it gives the most people the whole week for its cost.

Jason, 2027-01-01: "Make all the easy improvements! Don't assume the current system makes any sense." Until now every bus test took HRT's routes as given and ran
them more often. This keeps nothing but what's already built in rails and docks (the Tide and the ferry). It starts from an empty map.

Who and where: today's people on today's ground (upcycle_in_place's "today"), nobody moved, nothing built. Stores, clinics and congregations where they are, pharmacies
from pharmacy_places.py, today's jobs. A park and a library close by are taken as given, as in every step after Poplar Hall's.
What a line can be: any way through the region's streets (streets.py) between two places worth going, or from a neighborhood to a shopping street and on to another
neighborhood; or any of today's own weekday routes (HRT's, Williamsburg's, Suffolk's), as it runs today. New lines stop about every 350 meters, go at the speed HRT's buses make on each kind of road, and have no lanes of their own.
Every line runs every ten minutes, both ways, seven days, 6 am to 10 pm, and costs HRT's own $125.58 an hour with its own layovers.
How one is picked: the week is groceries and a pharmacy in 20 minutes door to door, worship in 30, a clinic and 25,000 jobs in 45, and a way out of town in 60. Each round scores every
candidate by how much nearer it brings people to having all of it, with changes to the lines already there, per dollar a year. The best ones are added and everything is timed again.
Nobody's stop for free: someone who has a bus stop within ten minutes' walk today is worth half a week more if they still have one (KEEP). Without that rule, on the ground close
to Norfolk, a $97 million map took the bus from 427,000 people. Lines are charged for whole buses, so two that end in the same place run through as one when that saves a bus. After every 25 lines, any line whose loss would cost less
than the newest line adds is taken out. The times here use an average wait (five minutes); reach.py then tests the result against a real timetable, and the two agree within two points.
What it can't see: no line earned its way across the harbor, so redraw_score.py prices keeping the four of today's buses that cross it, on top. Nobody has checked turns, bridges, stops or drivers' shifts.
LEVEL=centres draws for the region once there are homes on the strip malls (upcycle_in_place's "centres"), with a store wherever enough people live within a walk to keep it open.

    DESIGN=raw/whole/keep.pkl python3 reach/redraw.py design 430              # from data/; about ten minutes on four cores; stops at $430 million a year
    DESIGN=raw/whole/keep.pkl TAG=keep python3 reach/redraw.py feed 400       # a timetable for the network as it stood at $400 million, and a config for reach.py
    python3 -I reach/reach.py raw/whole/keep_400_1.cfg raw/whole/keep_400_1.json 4
    python3 reach/redraw_score.py                                              # says how to write output/redraw.json, the record the pages read
"""
import os; os.environ["GROUND"] = "whole"                                 # the whole region (scripts/twin.py)
import csv, json, math, os, pickle, sys, time
from collections import defaultdict
from multiprocessing import Pool
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__)); DATA = os.path.normpath(os.path.join(HERE, "..")); sys.path[:0] = [HERE, os.path.join(DATA, "scripts")]; os.chdir(DATA)
import streets as ST
KX, KY = ST.KX, ST.KY
WALK, CIRC, ACCESS, XFER, CHANGE = 1.34, 1.3, 800.0, 400.0, 30.0           # reach.py's walk; CHANGE: its minute at a stop, half of which an average wait already holds
EVERY, HOURS, LAYOVER, COST_H, GAP = 600, (6, 22), 1.288, 125.58, 350.0
NEED = ["grocery", "pharmacy", "clinic", "worship", "travel"]; LIMIT = np.array([20, 20, 45, 30, 60, 45]) * 60.0; JOBS = 25000; BIG = 1e7
PACE = list(json.load(open("output/bus_speeds.json"))["seconds_a_meter"].values()); AIRLINE = {"ORF", "PHF", "RIC", "BWI", "DCA", "IAD", "PHL"}
LEVEL = os.environ.get("LEVEL") or "today"                                  # "centres": with homes on the strip malls, and stores wherever there are neighbors to keep them
SEED, CANDS, OUT = 7, 13500, os.environ.get("DESIGN") or "raw/whole/design.pkl"
foot = lambda d: d * CIRC / WALK
HARBOR = ("961", "966", "967", "972")
KEEP = float(os.environ.get("KEEP") or .5)                                  # what it's worth, in weeks, that someone with a bus stop today still has one


def dollars(sec):
    """A year of a line that takes sec one way: HRT's layovers, and never less than whole buses with a tenth of the trip to rest."""
    return max(2 * sec * LAYOVER, math.ceil(2.2 * sec / EVERY) * EVERY) / EVERY * (HOURS[1] - HOURS[0]) * 365 * COST_H


def load():
    import unsprawl as U, upcycle_in_place as I
    G = I.grid(); mil = G["c"] == U.C["military"]; O = json.load(open(f"output/reach_whole/orig_inplace_{LEVEL}.json")); here = G["pop"] if LEVEL == "today" else I.layouts(G)[0][LEVEL]; off = np.where(mil, 0, here); w = []; kept = []
    T, W = I.thresholds(), I.walkshed(here)
    for o in O:
        i, j = map(int, o["id"].split("_")); s = (slice(i * 4, i * 4 + 4), slice(j * 4, j * 4 + 4)); w.append(off[s].sum())
        kept.append([LEVEL != "today" and k in T and (off[s] * (W[s] >= T[k])).sum() > .5 * off[s].sum() for k in NEED])   # where most of a square's people have enough neighbors in a walk to keep the store
    D = json.load(open("raw/reach/dest/whole.json")); D["pharmacy"] = json.load(open("output/pharmacy_places.json"))["list"]
    D["travel"] = [p for p in D["travel"] if p["t"].get("aeroway") != "aerodrome" or p["t"].get("iata") in AIRLINE]; at = lambda L: np.array([ST.xy(p["lat"], p["lon"]) for p in L])
    J = np.array(json.load(open(f"output/reach_whole/jobs_inplace_{LEVEL}.json")), float); jx = np.c_[J[:, 1] * KX, J[:, 0] * KY]; z = {}; q = np.floor(jx / 800).astype(int)
    for i, k in enumerate(map(tuple, q)): z.setdefault(k, []).append(i)
    Z = sorted(((J[i, 2].sum(), i) for i in z.values()), key=lambda v: -v[0]); tot = J[:, 2].sum(); cum = 0; keep = []
    for n, i in Z:
        if cum > .93 * tot: break
        keep.append((n, np.average(jx[i], axis=0, weights=J[i, 2]))); cum += n
    return dict(cells=np.array([ST.xy(o["lat"], o["lon"]) for o in O]), pop=np.array(w), dest=[at(D[k]) for k in NEED], zones=np.array([p for _, p in keep]), zn=np.array([n for n, _ in keep]), ids=[o["id"] for o in O], kept=np.array(kept).T)


def near_min(tree, pts, r):
    d, _ = tree.query(pts, distance_upper_bound=r); return np.where(np.isfinite(d), foot(d), BIG)


class Line:
    """Stops with their places, the seconds from the first, and who and what is in walking distance of each."""
    def __init__(s, xy, t, name, path=None):
        s.xy, s.t, s.name, s.path = np.asarray(xy), np.asarray(t, float), name, path; s.cost = dollars(s.t[-1])
        k = C["ctree"].query_ball_point(s.xy, ACCESS); s.ci = np.concatenate([np.array(v, int) for v in k]) if k.size else np.zeros(0, int); s.cs = np.repeat(np.arange(len(s.xy)), [len(v) for v in k])
        s.cw = foot(np.hypot(*(C["cells"][s.ci] - s.xy[s.cs]).T)); s.eg = np.array([near_min(tr, s.xy, ACCESS) for tr in C["dtree"]])       # needs x stops
        z = C["ztree"].query_ball_point(s.xy, ACCESS); s.zi = np.concatenate([np.array(v, int) for v in z]); s.zs = np.repeat(np.arange(len(s.xy)), [len(v) for v in z]); s.zw = foot(np.hypot(*(C["zones"][s.zi] - s.xy[s.zs]).T))


C = {}


def setup():
    C.update(load()); C["ctree"] = cKDTree(C["cells"]); C["dtree"] = [cKDTree(d) for d in C["dest"]]; C["ztree"] = cKDTree(C["zones"])
    C["walk"] = np.where(C["kept"], 0, np.array([foot(t.query(C["cells"])[0]) for t in C["dtree"]])); d = np.hypot(C["cells"][:, None, 0] - C["zones"][None, :, 0], C["cells"][:, None, 1] - C["zones"][None, :, 1]); C["zwalk"] = foot(d).astype(np.float32)
    C["walk"] = np.vstack([C["walk"], [reach_jobs(C["zwalk"])], [np.full(len(C["pop"]), BIG)]])                     # the last row: seconds on foot to any stop
    pats, stops = ST.hops("all"); C["had"] = foot(cKDTree([stops[i] for i in {i for p in pats for i in p}]).query(C["cells"])[0]) <= 600


def reach_jobs(T):
    """Seconds until 25,000 jobs are in reach, for each row of times to the job zones."""
    o = np.argsort(T, 1); c = np.cumsum(C["zn"][o], 1); i = (c < JOBS).sum(1); ok = i < T.shape[1]; return np.where(ok, np.take_along_axis(T, o, 1)[np.arange(len(T)), np.minimum(i, T.shape[1] - 1)], BIG)


def soft(t): return 1 / (1 + np.exp(np.clip((t - LIMIT[:, None]) / 90.0, -40, 40)))


def worth(t, u=slice(None)):
    """How near each cell is to the whole week, and whether anyone there who has a bus stop today still has one (the last row of t)."""
    s = soft(t[:6]); return .35 * s.mean(0) + .65 * s.prod(0) + KEEP * C["had"][u] * (t[6] <= 600)


def timing(lines):
    """Every need's seconds from each cell on this set of lines (an average wait), and from each stop on foot."""
    if not lines: return C["walk"].copy(), np.zeros((0, 2)), np.zeros((6, 0))
    n = [len(l.xy) for l in lines]; at = np.cumsum([0] + n); N = at[-1]; X = np.concatenate([l.xy for l in lines]); a, b, w = [], [], []
    def add(i, j, v): a.append(np.asarray(i)); b.append(np.asarray(j)); w.append(np.broadcast_to(np.asarray(v, float), np.shape(i)))
    S = np.arange(N); add(S, N + S, EVERY / 2); add(S, 2 * N + S, EVERY / 2); add(N + S, S, .01); add(2 * N + S, S, .01)
    for l, o in zip(lines, at): i = o + np.arange(len(l.xy) - 1); h = np.maximum(np.diff(l.t), 1); add(N + i, N + i + 1, h); add(2 * N + i + 1, 2 * N + i, h)
    p = cKDTree(X).query_pairs(XFER, output_type="ndarray"); v = foot(np.hypot(*(X[p[:, 0]] - X[p[:, 1]]).T)) + CHANGE; add(p[:, 0], p[:, 1], v); add(p[:, 1], p[:, 0], v)
    eg = np.concatenate([l.eg for l in lines], 1); nz = len(C["zones"]); M = 3 * N + 5 + nz
    for k in range(5): i = np.flatnonzero(eg[k] < BIG); add(i, np.full(len(i), 3 * N + k), np.maximum(eg[k][i], 1))
    zi = np.concatenate([l.zi for l in lines]); zs = np.concatenate([l.zs + o for l, o in zip(lines, at)]); add(zs, 3 * N + 5 + zi, np.maximum(np.concatenate([l.zw for l in lines]), 1))
    i, j, v = map(np.concatenate, (a, b, w)); o = np.lexsort((v, j, i)); i, j, v = i[o], j[o], v[o]; f = np.r_[True, (i[1:] != i[:-1]) | (j[1:] != j[:-1])]; R = coo_matrix((v[f], (j[f], i[f])), shape=(M, M)).tocsr()   # reversed: times to, not from
    V = dijkstra(R, indices=3 * N + np.arange(5 + nz), limit=3700)[:, :N]; V = np.where(np.isfinite(V), V, BIG).astype(np.float32); ZT = V[5:].T
    ci = np.concatenate([l.ci for l in lines]); cs = np.concatenate([l.cs + q for l, q in zip(lines, at)]); cw = np.concatenate([l.cw for l in lines]); o = np.argsort(ci, kind="stable"); ci, cs, cw = ci[o], cs[o], cw[o]
    T = C["walk"].copy(); u, st = np.unique(ci, return_index=True); T[6, u] = np.minimum.reduceat(cw, st)
    for k in range(5): T[k, u] = np.minimum(T[k, u], np.minimum.reduceat(V[k][cs] + cw, st))
    z = np.minimum(C["zwalk"][u], np.minimum.reduceat(ZT[cs] + cw[:, None].astype(np.float32), st, axis=0)); T[5, u] = reach_jobs(z)
    return T, X, np.vstack([V[:5], [reach_jobs(ZT)]])


def whole(T): return float(C["pop"][(T[:6] <= LIMIT[:, None]).all(0)].sum() / C["pop"].sum())


def lost(T): return float(C["pop"][C["had"] & (T[6] > 600)].sum())


def gain(l, T, tree, V, base):
    """What one more line would do for the people beside it: ride it to a place, or to a stop where the lines already there go on."""
    n = len(l.xy); v = np.vstack([l.eg, np.full(n, BIG)]); ride = np.abs(l.t[:, None] - l.t[None, :])
    if tree is not None:
        d, i = tree.query(l.xy, k=4, distance_upper_bound=XFER); ok = np.isfinite(d); i = np.where(ok, i, 0); add = np.where(ok, foot(d) + CHANGE, BIG)
        v = np.minimum(v, (V[:, i] + add[None]).min(2))
    jobs = np.full(n, BIG)
    if len(l.zi):
        z = np.unique(l.zi); m = np.full((n, len(z)), BIG); m[l.zs, np.searchsorted(z, l.zi)] = l.zw; t = np.array([(ride[s][:, None] + m).min(0) for s in range(n)]); o = np.argsort(t, 1); c = np.cumsum(C["zn"][z][o], 1); i = (c < JOBS).sum(1); ok = i < len(z); jobs[ok] = np.take_along_axis(t, o, 1)[np.flatnonzero(ok), i[ok]]
    best = (v[:, None, :] + ride[None]).min(2); best[5] = np.minimum(best[5], jobs); t = best[:, l.cs] + EVERY / 2 + l.cw; o = np.argsort(l.ci, kind="stable"); u, st = np.unique(l.ci[o], return_index=True)
    if not len(u): return 0.0
    new = np.minimum(T[:, u], np.minimum.reduceat(np.vstack([t, l.cw])[:, o], st, axis=1)); return float(((worth(new, u) - base[u]) * C["pop"][u]).sum())


def today():
    """HRT's, Williamsburg's and Suffolk's own weekday routes, each as its longest pattern runs at midday."""
    pats, stops = ST.hops("all"); out = []
    for p, runs in pats.items():
        m = sum(math.dist(stops[a], stops[b]) for a, b in zip(p, p[1:])); t = np.median(np.array([np.array(r) - r[0] for r in runs]), 0)
        if m > 2000 and t[-1] > 0: out.append((m, p, t))
    out.sort(key=lambda q: -q[0]); keep = []
    for m, p, t in out:                                                   # one pattern a pair: drop any whose stops are mostly on, or across the street from, a longer one's
        X = np.array([stops[s] for s in p])
        if all((cKDTree(K[0]).query(X)[0] < 120).mean() < .85 for K in keep): keep.append((X, t))
    return keep


def fixed():
    """The Tide and the Elizabeth River Ferry, from HRT's timetable: rails and docks that are already there."""
    c = json.load(open("output/reach_whole/inplace_today.cfg.json")); d = c["feeds"]["hrt"]; rd = lambda f: csv.DictReader(open(f"{d}/{f}", encoding="utf-8-sig")); kind = {r["route_id"]: r["route_type"] for r in rd("routes.txt") if r["route_type"] != "3"}
    trip = {r["trip_id"]: r["route_id"] for r in rd("trips.txt") if r["route_id"] in kind}; stops = {r["stop_id"]: ST.xy(float(r["stop_lat"]), float(r["stop_lon"])) for r in rd("stops.txt") if r.get("stop_lat")}; rows = defaultdict(list)
    for r in rd("stop_times.txt"):
        if r["trip_id"] in trip and r["arrival_time"]: h, m, s = map(int, r["departure_time"].split(":")); rows[r["trip_id"]].append((int(r["stop_sequence"]), r["stop_id"], h * 3600 + m * 60 + s))
    best = {}
    for q, x in rows.items():
        x.sort(); k = trip[q]
        if k not in best or len(x) > len(best[k]): best[k] = x
    return [(np.array([stops[q[1]] for q in x]), np.array([q[2] - x[0][2] for q in x]), "the Tide" if kind[k] == "0" else "the ferry" if kind[k] == "4" else "rail or ferry " + k) for k, x in best.items()]


def anchors(S, rng):
    from scipy.cluster.vq import kmeans2
    def merge(P, r):
        keep = []
        for p in P:
            if all(math.dist(p, q) > r for q in keep): keep.append(p)
        return np.array(keep)
    shops = merge(np.vstack([C["dest"][0], C["dest"][1]]), 500); inside = cKDTree(C["cells"]).query(shops)[0] < 800; shops = shops[inside]; jobs = merge(C["zones"][:90], 1500); hubs = merge(C["dest"][4][cKDTree(C["cells"]).query(C["dest"][4])[0] < 2500], 400)
    w = C["pop"] / C["pop"].sum(); homes, _ = kmeans2(C["cells"][rng.choice(len(w), 40000, p=w)] + rng.normal(0, 90, (40000, 2)), 480, seed=SEED, minit="++")
    on = np.unique(S["E"][S["E"][:, 3] > 0][:, 0].astype(int)); tr = cKDTree(S["P"][on]); snap = lambda P: np.unique(on[tr.query(P)[1]]); return snap(shops), snap(np.vstack([jobs, hubs])), snap(homes)


def paths(job):
    """Ways out of one place to others, along streets, leaning toward streets with people short of something."""
    src, dst, W = job; d, pre = dijkstra(W, indices=src, return_predecessors=True, limit=5400); out = []
    for b in dst:
        if not np.isfinite(d[b]): continue
        p = [int(b)]
        while p[-1] != src: p.append(int(pre[p[-1]]))
        out.append(np.array(p[::-1], np.int32))
    return src, out


def to_line(p):
    """Stops every 350 meters or so along a path; on a freeway, none."""
    S = C["S"]; k = np.array([C["kind"][(int(a), int(b))] for a, b in zip(p, p[1:])]); m = np.hypot(*np.diff(S["P"][p], axis=0).T); t = np.r_[0, np.cumsum(m * np.array(PACE)[k])]; pick, run = [0], 0.0
    for i in range(1, len(p) - 1):
        run += m[i - 1]
        if run >= GAP and k[i - 1] > 0 and k[i] > 0: pick.append(i); run = 0
    pick = pick[:-1] + [len(p) - 1] if run < GAP / 2 and len(pick) > 1 else pick + [len(p) - 1]; return Line(S["P"][p[pick]], t[pick], "new", p), float(m.sum())


def make(ps):
    out = []
    for p in ps:
        if len(np.unique(p)) < .9 * len(p): continue                     # doubles back on itself
        l, m = to_line(p)
        if 2500 < m < 26000 and len(l.xy) > 4: out.append(l)
    return out


def pool_of_lines(S, T, rng, P):
    """A fresh set of candidates for where people are short now."""
    short = C["pop"] * (1 + KEEP * C["had"] - worth(T)); mid = (S["P"][S["E"][:, 0].astype(int)] + S["P"][S["E"][:, 1].astype(int)]) / 2; d, i = C["ctree"].query(mid, distance_upper_bound=450); pr = np.where(np.isfinite(d), short[np.minimum(i, len(short) - 1)], 0); pr = np.minimum(pr / 500, 1)
    k = S["E"][:, 3].astype(int); W, _ = ST.graph(S, np.maximum(S["E"][:, 2], .1) * np.array(PACE)[k] * np.array([1, 1, 1, 1.25])[k] * (1 - .55 * pr * (k > 0))); shops, jobs, homes = C["anch"]; every = np.unique(np.r_[shops, jobs, homes]); X = S["P"]
    hs = np.array([short[C["ctree"].query_ball_point(X[h], 900)].sum() for h in homes]); todo = defaultdict(set); near = lambda a, B, lo, hi: B[(lambda q: (q > lo) & (q < hi))(np.hypot(*(X[B] - X[a]).T))]
    for _ in range(CANDS // 3): a = rng.choice(every); B = near(a, every, 2500, 15000); [todo[int(a)].add(int(b)) for b in rng.choice(B, min(2, len(B)), replace=False)]
    for a in shops: [todo[int(a)].add(int(b)) for b in near(a, homes, 300, 7000)]
    got = dict(P.imap_unordered(paths, [(a, sorted(b), W) for a, b in todo.items()], chunksize=4)); end = {a: {int(p[-1]): p for p in v} for a, v in got.items()}; ps = []; hi = dict(zip(homes.tolist(), hs))
    for a, v in end.items(): ps += [p for b, p in v.items() if math.dist(X[a], X[b]) > 2400]
    for a in shops.tolist():                                            # a neighborhood, a shopping street, another neighborhood
        v = [b for b in end.get(a, {}) if b in hi]
        if len(v) < 2: continue
        q = np.array([hi[b] for b in v]) + 1; q /= q.sum()
        for _ in range(int(CANDS / len(shops))):
            b, c = rng.choice(len(v), 2, replace=False, p=q); u, w = X[v[b]] - X[a], X[v[c]] - X[a]
            if (u @ w) / (np.hypot(*u) * np.hypot(*w) + 1) < .7: ps.append(np.r_[end[a][v[b]][::-1], end[a][v[c]][1:]])
    ps = [p for p in ps if all((int(x), int(y)) in C["kind"] for x, y in zip(p, p[1:]))]       # a way out reversed has to be a way in
    return [l for c in P.imap_unordered(make, [ps[i:i + 60] for i in range(0, len(ps), 60)]) for l in c]


def score(job):
    ls, T, X, V = job; tree = cKDTree(X) if len(X) else None; base = worth(T); return [gain(l, T, tree, V, base) for l in ls]


def without(job):
    lines, i = job; return float((worth(timing(lines[:i] + lines[i + 1:])[0]) * C["pop"]).sum())


def joined(a, b):
    """Two lines run as one, where an end of each meets."""
    best = min(((math.dist(x.xy[-1], y.xy[0]), i, j) for i, x in enumerate((a, flip(a))) for j, y in enumerate((b, flip(b)))), key=lambda q: q[0])
    if best[0] > 300: return None
    x, y = (a, flip(a))[best[1]], (b, flip(b))[best[2]]; gap = max(best[0] * PACE[2] * 1.3, 15); path = None if x.path is None or y.path is None else np.r_[x.path, y.path]
    return Line(np.vstack([x.xy, y.xy]), np.r_[x.t, x.t[-1] + gap + y.t], "new", path) if x.t[-1] + y.t[-1] < 4500 else None


def flip(l): q = object.__new__(Line); q.__dict__.update(l.__dict__); q.xy, q.t, q.path = l.xy[::-1], l.t[-1] - l.t[::-1], None if l.path is None else l.path[::-1]; return q


def join(job):
    lines, i, j, rate = job; l = joined(lines[i], lines[j])
    if l is None: return -1.0, None
    new = [q for k, q in enumerate(lines) if k not in (i, j)] + [l]; return float((worth(timing(new)[0]) * C["pop"]).sum()) - .9 * rate * (l.cost - lines[i].cost - lines[j].cost), l


def design(budget=520e6):
    t0 = time.time(); rng = np.random.default_rng(SEED); setup(); S = C["S"] = pickle.load(open("raw/whole/streets.pkl", "rb")); C["kind"] = {}; E = S["E"]
    for a, b, m, k in E: q = (int(a), int(b)); C["kind"][q] = min(C["kind"].get(q, 9), int(k))
    C["anch"] = anchors(S, rng); lines = [Line(x, t, n) for x, t, n in fixed()]; old = [Line(x, t, "HRT") for x, t in today()]; log = []; print("places", [len(a) for a in C["anch"]], "zones", len(C["zn"]), "HRT routes", len(old), "built already", [(l.name, len(l.xy), round(l.cost / 1e6, 1)) for l in lines], flush=True)
    with Pool(4) as P:
        T, X, V = timing(lines); cands = None; n = 0
        while sum(l.cost for l in lines) < budget:
            if n % 25 == 0:
                if n:
                    full = float((worth(T) * C["pop"]).sum()); loss = np.array(P.map(without, [(lines, i) for i in range(len(lines))], chunksize=2)); rate = (full - loss) / np.array([l.cost for l in lines]); drop = [i for i in np.argsort(rate) if rate[i] < .6 * last and lines[i].name in ("new", "HRT")][:4]
                    for _ in range(6):                                       # run lines through where their ends meet: no wait, and fewer buses idling
                        ends = [(i, j) for i in range(len(lines)) for j in range(i) if lines[i].name in ("new", "HRT") and lines[j].name in ("new", "HRT") and min(math.dist(a, b) for a in lines[i].xy[[0, -1]] for b in lines[j].xy[[0, -1]]) < 300]
                        if not ends: break
                        rng.shuffle(ends); r = P.map(join, [(lines, i, j, last) for i, j in ends[:48]], chunksize=1); k = max(range(len(r)), key=lambda k: r[k][0])
                        if r[k][0] <= full * 1.0002: break
                        lines = [q for m, q in enumerate(lines) if m not in ends[k]] + [r[k][1]]; T, X, V = timing(lines); full = float((worth(T) * C["pop"]).sum()); drop = []; print("   ran two lines through", flush=True)
                    if drop: lines = [l for i, l in enumerate(lines) if i not in drop]; T, X, V = timing(lines); print("   dropped", len(drop), flush=True)
                cands = pool_of_lines(S, T, rng, P) + old; g = np.full(len(cands), np.inf); print(f"   {len(cands)} candidates, {time.time() - t0:.0f} s", flush=True)
            cost = np.array([l.cost for l in cands]); best = -1.0; o = np.argsort(-g / cost); done = 0                          # a line's gain mostly shrinks as others arrive, so score the most promising first and stop when none left could win
            while done < len(o):
                q = o[done:done + (len(o) if np.isinf(g[o[done]]) else 240)]; parts = np.array_split(q, 4 * max(1, len(q) // 400)) ; r = P.map(score, [([cands[i] for i in p], T, X, V) for p in parts if len(p)], chunksize=1); g[q] = np.concatenate([np.array(v) for v in r]); done += len(q); best = (g / cost)[o[:done]].max()
                if done < len(o) and g[o[done]] / cost[o[done]] < best: break
            i = int(np.argmax(g / cost)); last = g[i] / cost[i]
            if g[i] <= 1: break
            lines = lines + [cands[i]]; g[i] = -1; T, X, V = timing(lines); n += 1; log.append(dict(lines=list(lines), dollars=sum(l.cost for l in lines), whole=whole(T), lost=lost(T), needs=[float(C["pop"][T[k] <= LIMIT[k]].sum() / C["pop"].sum()) for k in range(6)]))
            if n % 5 == 0: print(f"{n:4d} {len(lines)} lines ${log[-1]['dollars'] / 1e6:5.0f}M  whole week {100 * log[-1]['whole']:.1f}  lose {log[-1]['lost'] / 1e3:.0f}k  {[round(100 * v) for v in log[-1]['needs']]}  {lines[-1].name} {time.time() - t0:.0f} s", flush=True)
            if n % 25 == 0: save(log)
    save(log)


def save(log):
    """Plain arrays: every line ever used once, and which were running at each step."""
    ix, L = {}, []
    for q in log:
        for l in q["lines"]:
            if id(l) not in ix: ix[id(l)] = len(L); L.append(dict(xy=l.xy, t=l.t, name=l.name, path=l.path, cost=l.cost))
    pickle.dump(dict(lines=L, steps=[{**q, "lines": [ix[id(l)] for l in q["lines"]]} for q in log]), open(OUT, "wb"))


def saved(f=None):
    d = pickle.load(open(f or OUT, "rb")); return [{**q, "lines": [d["lines"][i] for i in q["lines"]]} for q in d["steps"]]


def at_money(log, millions):
    """The network as it stood when the next line would have gone over this much a year."""
    return max((q for q in log if q["dollars"] <= millions * 1e6), key=lambda q: q["dollars"])


def harbor():
    """Today's buses across the harbor, as they run now. No new line earned a crossing, so these stay on top of the new map (redraw_score.py prices them)."""
    src = "raw/gtfs/feed/"; d = "raw/whole/harbor"; os.makedirs(d, exist_ok=True); rows = lambda f: list(csv.DictReader(open(src + f, encoding="utf-8-sig")))
    def put(f, r): w = csv.DictWriter(open(f"{d}/{f}", "w", newline=""), r[0]); w.writeheader(); w.writerows(r)
    ours = {r["route_id"] for r in rows("routes.txt") if r["route_short_name"] in HARBOR}; trips = [r for r in rows("trips.txt") if r["route_id"] in ours]; on = {r["trip_id"] for r in trips}; times = [r for r in rows("stop_times.txt") if r["trip_id"] in on]; at = {r["stop_id"] for r in times}
    put("trips.txt", trips); put("stop_times.txt", times); put("stops.txt", [r for r in rows("stops.txt") if r["stop_id"] in at]); put("calendar.txt", rows("calendar.txt")); put("calendar_dates.txt", rows("calendar_dates.txt")); return d


def feed(millions, seed=1):
    """A timetable with each line starting its ten minutes at its own moment, and reach.py's settings with the registry's pharmacies."""
    q = at_money(saved(), millions); d = f"raw/whole/{os.environ.get('TAG') or 'feed'}_{millions:g}_{seed}"; os.makedirs(d, exist_ok=True); rng = np.random.default_rng(seed); hms = lambda s: f"{int(s) // 3600:02d}:{int(s) // 60 % 60:02d}:{int(s) % 60:02d}"
    w = lambda f, head, rows: csv.writer(open(f"{d}/{f}.txt", "w", newline="")).writerows([head, *rows]); trips, times, stops = [], [], []
    for i, l in enumerate(q["lines"]):
        stops += [(f"{i}_{j}", l["name"], x[1] / KY, x[0] / KX) for j, x in enumerate(l["xy"])]
        for way in (0, 1):
            t = l["t"] if not way else l["t"][-1] - l["t"][::-1]; ids = [f"{i}_{j}" for j in range(len(l["t"]))][::-1 if way else 1]; o = int(rng.integers(EVERY))
            for k, t0 in enumerate(range(HOURS[0] * 3600 + o, HOURS[1] * 3600, EVERY)): trips.append((i, "all", f"{i}.{way}.{k}")); times += [(f"{i}.{way}.{k}", hms(t0 + v), hms(t0 + v), s, n + 1) for n, (s, v) in enumerate(zip(ids, t))]
    w("stops", ["stop_id", "stop_name", "stop_lat", "stop_lon"], stops); w("trips", ["route_id", "service_id", "trip_id"], trips); w("stop_times", ["trip_id", "arrival_time", "departure_time", "stop_id", "stop_sequence"], times)
    w("calendar", ["service_id", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "start_date", "end_date"], [("all", *"1111111", "20260101", "20271231")])
    D = json.load(open("raw/reach/dest/whole.json")); D["pharmacy"] = [dict(lat=p["lat"], lon=p["lon"], t={}) for p in json.load(open("output/pharmacy_places.json"))["list"]]; json.dump(D, open("raw/whole/dest.json", "w"))
    over = harbor(); cfg = json.load(open(f"output/reach_whole/inplace_{LEVEL}.cfg.json")); cfg["dest"] = "raw/whole/dest.json"; json.dump(cfg, open(f"raw/whole/hrt{'' if LEVEL == 'today' else '_' + LEVEL}.cfg", "w")); O = json.load(open(cfg["origins"])); w = np.array([o["pop"] for o in O]); pick = np.random.default_rng(3).choice(len(O), 800, p=w / w.sum()); json.dump([{**O[i], "pop": 1} for i in pick], open("raw/whole/some.json", "w"))
    json.dump({**cfg, "origins": "raw/whole/some.json"}, open("raw/whole/some_hrt.cfg", "w")); json.dump({**cfg, "name": "a sample of 800 people", "origins": "raw/whole/some.json", "feeds": {"new": d, "harbor": over}}, open(d.replace("whole/", "whole/some_") + ".cfg", "w")); json.dump({**cfg, "name": f"redrawn, ${millions:g}M", "feeds": {"new": d, "harbor": over}}, open(d + ".cfg", "w")); print(d, len(q["lines"]), "lines", round(q["dollars"] / 1e6, 1), "M", round(100 * q["whole"], 1))


if __name__ == "__main__":
    if sys.argv[1] == "feed": feed(float(sys.argv[2]), int(sys.argv[3]) if len(sys.argv) > 3 else 1)
    if sys.argv[1] == "design": design(float(sys.argv[2]) * 1e6 if len(sys.argv) > 2 else 520e6)
