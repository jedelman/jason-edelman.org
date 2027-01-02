"""Nobody loses their bus: more lines on top of the redrawn map, for the people whose stop it takes away.

Jason, 2027-01-01: "if we get a better outcome at half the cost with an optimized network, why not use those cost savings to improve service for that 47k?"
redraw.py's map leaves about 78,000 people more than a ten-minute walk from any stop who have one now, and about 42,000 who could get to one of the week's places in time on
today's buses and couldn't on the new ones. This starts from that map and adds lines one at a time, each the one that gives the most of them back what they had for its money (with a
say for what it does for anyone's week). It prints every size, and the front page's is the one where bringing back the next person starts to cost about what a car does, $6,600 a year
(scripts/car_cost.py). Lines may be as short as 1.2 km here, because a bus to the next line is a good bus when that line comes every ten minutes.
Everything else is redraw.py's: real streets, today's speeds, every ten minutes, HRT's cost.
For comparison, todays() prices the other way: keep enough of today's routes, on today's timetable, that everyone who would lose a stop keeps one.

    DESIGN=raw/whole/keep.pkl python3 reach/bring_back.py 400 raw/whole/back.pkl          # from data/, about five minutes on four cores
    DESIGN=raw/whole/keep.pkl python3 reach/bring_back.py todays 400
"""
import os; os.environ["GROUND"] = "whole"                                 # the whole region (scripts/twin.py)
import csv, json, math, pickle, sys, time
from collections import Counter, defaultdict
from multiprocessing import Pool
import numpy as np
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
import redraw as R
C, ST = R.C, R.ST
STOP_WORTH = 3.0                                                           # in weeks, against redraw.py's half, for a stop or a place someone has today: this stage is for them
LIMITS = R.LIMIT[:, None]; _worth = R.worth


def kept(t): return .5 / (1 + np.exp(np.clip((t[:6] + 45 - LIMITS) / 60.0, -40, 40))) + .5 * (t[:6] + 45 <= LIMITS)      # three quarters of a minute to spare: the timetable isn't an average


def worth(t, u=slice(None)): return _worth(t, u) - STOP_WORTH * (C["met"][:, u] * (1 - kept(t))).sum(0)


def out_of_luck(T):
    """People without a stop they have today, without a place they can get to today, and without one or the other."""
    a = C["had"] & (T[6] > 600); b = (C["met"] & (T[:6] > LIMITS)).any(0); p = C["pop"]; return p[a].sum(), p[b].sum(), p[a | b].sum()


def start(millions):
    R.setup(); B = {o["id"]: o for o in json.load(open("raw/whole/hrt.json"))["bg"]}; row = lambda o: [o is not None and (o["j45"] >= R.JOBS if k == "j45" else o[k] is not None and o[k] <= m) for k, m in zip([*R.NEED, "j45"], R.LIMIT / 60)]
    C["met"] = np.array([row(B.get(i)) for i in C["ids"]]).T; R.worth = worth; q = R.at_money(R.saved(), millions); return [R.Line(l["xy"], l["t"], l["name"], l["path"]) for l in q["lines"]]


def make(ps):
    out = []
    for p in ps:
        if len(np.unique(p)) < .9 * len(p): continue
        l, m = R.to_line(p)
        if 1200 < m < 16000 and len(l.xy) > 3: out.append(l)
    return out


def candidates(S, T, X, P, rng, left):
    """Streets from where they live to a shopping street, a job center or a line that's already there; and from one such neighborhood through a shop to another."""
    E, xy = S["E"], S["P"]; k = E[:, 3].astype(int); mid = (xy[E[:, 0].astype(int)] + xy[E[:, 1].astype(int)]) / 2; d, i = C["ctree"].query(mid, distance_upper_bound=450); pr = np.where(np.isfinite(d), left[np.minimum(i, len(left) - 1)], 0); pr = np.minimum(pr / 200, 1)
    W, _ = ST.graph(S, np.maximum(E[:, 2], .1) * np.array(R.PACE)[k] * np.array([1, 1, 1, 1.25])[k] * (1 - .6 * pr * (k > 0))); on = np.unique(E[E[:, 3] > 0][:, 0].astype(int)); tr = cKDTree(xy[on]); snap = lambda P: np.unique(on[tr.query(P)[1]])
    o = np.argsort(-left); keep = []
    for c in o[left[o] > 0]:
        if all(math.dist(C["cells"][c], C["cells"][j]) > 350 for j in keep): keep.append(c)
    homes = snap(C["cells"][keep]); shops, jobs, _ = C["anch"]; lines = snap(X[rng.permutation(len(X))]); ends = np.unique(np.r_[shops, jobs]); todo = defaultdict(set)
    for h in homes:
        for B, n, lo, hi in ((ends, 14, 900, 9000), (lines, 10, 500, 5000), (homes, 10, 900, 7000)):
            q = np.hypot(*(xy[B] - xy[h]).T); j = np.flatnonzero((q > lo) & (q < hi)); j = j[np.argsort(q[j])]; j = np.unique(np.r_[j[:n // 2], rng.choice(j, min(n // 2, len(j)), replace=False)]) if len(j) else j; [todo[int(h)].add(int(b)) for b in B[j]]
    got = dict(P.imap_unordered(R.paths, [(a, sorted(b), W) for a, b in todo.items()], chunksize=4)); ps = [p for v in got.values() for p in v]; by = defaultdict(list)
    for p in ps: by[int(p[-1])].append(p)
    for v in by.values():                                                  # through the shop, to the next neighborhood
        for _ in range(min(6, len(v) * (len(v) - 1) // 2)): a, b = rng.choice(len(v), 2, replace=False); ps.append(np.r_[v[a], v[b][::-1][1:]])
    ps = [p for p in ps if all((int(x), int(y)) in C["kind"] for x, y in zip(p, p[1:]))]; return [l for c in P.imap_unordered(make, [ps[i:i + 60] for i in range(0, len(ps), 60)]) for l in c]


def add(millions, out):
    t0 = time.time(); rng = np.random.default_rng(R.SEED); lines = start(millions); S = C["S"] = pickle.load(open("raw/whole/streets.pkl", "rb")); C["kind"] = {}
    for a, b, m, k in S["E"]: q = (int(a), int(b)); C["kind"][q] = min(C["kind"].get(q, 9), int(k))
    C["anch"] = R.anchors(S, rng); R.KEEP = STOP_WORTH; old = [R.Line(x, t, "HRT") for x, t in R.today()]; log = []; T, X, V = R.timing(lines)
    def note(): a, b, c = out_of_luck(T); log.append(dict(lines=list(lines), dollars=sum(l.cost for l in lines), whole=R.whole(T), lost=a, needs=[], short=b, either=c)); q = log[-1]; print(f"{len(lines):4d} lines ${q['dollars'] / 1e6:6.1f}M  whole week {100 * q['whole']:.1f}  lost a stop {a / 1e3:5.1f}k  a place {b / 1e3:5.1f}k  either {c / 1e3:5.1f}k  {lines[-1].name} {time.time() - t0:.0f} s", flush=True)
    note()
    with Pool(4) as P:
        while len(log) < 130:
            left = C["pop"] * (C["had"] * (T[6] > 600) + (C["met"] & (T[:6] > LIMITS)).sum(0)); cands = candidates(S, T, X, P, rng, left) + old; cost = np.array([l.cost for l in cands]); g = np.full(len(cands), np.inf); print(f"   {len(cands)} candidates", flush=True); added = 0
            while added < 12:
                o = np.argsort(-g / cost); done = 0; best = -1.0
                while done < len(o):
                    q = o[done:done + (len(o) if np.isinf(g[o[done]]) else 240)]; parts = np.array_split(q, 4 * max(1, len(q) // 400)); r = P.map(R.score, [([cands[i] for i in p], T, X, V) for p in parts if len(p)], chunksize=1); g[q] = np.concatenate([np.array(v) for v in r]); best = max(best, (g[q] / cost[q]).max()); done += len(q)
                    if done < len(o) and g[o[done]] / cost[o[done]] < best: break
                i = int(np.argmax(g / cost))
                if cost[i] > 6600 * g[i] / STOP_WORTH: break                 # nothing left that's near worth it
                lines = lines + [cands[i]]; g[i] = -1; T, X, V = R.timing(lines); added += 1; note()
            if not added: break
    ix, L = {}, []
    for q in log:
        for l in q["lines"]:
            if id(l) not in ix: ix[id(l)] = len(L); L.append(dict(xy=l.xy, t=l.t, name=l.name, path=l.path, cost=l.cost))
    pickle.dump(dict(lines=L, steps=[{**q, "lines": [ix[id(l)] for l in q["lines"]]} for q in log]), open(out, "wb"))


def todays(millions):
    """The cheapest of today's routes, kept as they run now, that leave everyone who'd lose a stop within ten minutes of one."""
    import datetime
    lines = start(millions); T, X, V = R.timing(lines); left = C["pop"] * C["had"] * (T[6] > 600); g = lambda n: csv.DictReader(open("raw/gtfs/feed/" + n, encoding="utf-8-sig")); days = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"); ex = defaultdict(set); runs = Counter(); cal = list(g("calendar.txt"))
    for c in g("calendar_dates.txt"): ex[c["service_id"], c["date"]].add(c["exception_type"])
    for d, n in (("20261209", 5), ("20261212", 1), ("20261213", 1)):
        k = days[datetime.datetime.strptime(d, "%Y%m%d").weekday()]
        for c in cal:
            if "1" in ex[c["service_id"], d] or c[k] == "1" and c["start_date"] <= d <= c["end_date"] and "2" not in ex[c["service_id"], d]: runs[c["service_id"]] += n
    stop = {r["stop_id"]: ST.xy(float(r["stop_lat"]), float(r["stop_lon"])) for r in g("stops.txt")}; trip = {r["trip_id"]: r for r in g("trips.txt")}; name = {r["route_id"]: r["route_short_name"] for r in g("routes.txt")}; span = {}; at = defaultdict(set)
    for r in g("stop_times.txt"):
        if r["departure_time"]: h, m, s = map(int, r["departure_time"].split(":")); q = h * 3600 + m * 60 + s; a, b = span.get(r["trip_id"], (q, q)); span[r["trip_id"]] = (min(a, q), max(b, q))
        t = trip[r["trip_id"]]; runs[t["service_id"]] and at[name[t["route_id"]]].add(r["stop_id"])
    cost = Counter()
    for t, (a, b) in span.items(): cost[name[trip[t]["route_id"]]] += (b - a) / 3600 * runs[trip[t]["service_id"]] * 365 / 7 * R.LAYOVER * R.COST_H
    near = {k: R.foot(cKDTree(np.array([stop[i] for i in v])).query(C["cells"])[0]) <= 600 for k, v in at.items()}; total = 0; print(f"without their stop {left.sum():.0f}")
    while left.sum() > 400:
        k = max((k for k in near if cost[k] > 0), key=lambda k: left[near[k]].sum() / cost[k]); got = left[near[k]].sum()
        if got < 1: break
        total += cost[k]; left = np.where(near[k], 0, left); print(f"route {k}: ${cost[k] / 1e6:.2f}M, {got:.0f} people; so far ${total / 1e6:.1f}M, {left.sum():.0f} left")


if __name__ == "__main__":
    if sys.argv[1] == "todays": todays(float(sys.argv[2]))
    else: add(float(sys.argv[1]), sys.argv[2])
