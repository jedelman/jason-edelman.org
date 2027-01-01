"""Joins the new map's separate pieces, so one bus network covers the region.

redraw.py and bring_back.py buy lines for the week's errands, and nobody's errands need the next city over, so their map comes out in
pieces: Williamsburg's lines stop a mile and a half short of Newport News's. This adds the cheapest line along real streets that joins
each piece to another, smallest gaps first, choosing its two ends for what it also does for the week. Then it takes out any join that costs more than
$1,000 a year for each person living within ten minutes of the smaller side, the price redraw.py stops at. Harbor buses count as joins.

    python3 reach/join_up.py raw/whole/back.pkl 548.9 raw/whole/joined.pkl          # from data/, a minute or two on four cores
"""
import json, math, pickle, sys, time
from types import SimpleNamespace
from collections import defaultdict
from multiprocessing import Pool
import numpy as np
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
import redraw as R
import bring_back as B
C, ST = R.C, R.ST
PRICE, NEAR, ENDS = 1000.0, 3000.0, 14                                       # dollars a year a person; how far into each piece an end may go (m); ends tried on each side


def harbor_stops():
    """The stops of each harbor bus: places it joins already."""
    import csv
    d = R.harbor(); rd = lambda f: csv.DictReader(open(f"{d}/{f}.txt", encoding="utf-8-sig")); at = {r["stop_id"]: ST.xy(float(r["stop_lat"]), float(r["stop_lon"])) for r in rd("stops")}; route = {r["trip_id"]: r["route_id"] for r in rd("trips")}; on = defaultdict(set)
    for r in rd("stop_times"): on[route[r["trip_id"]]].add(r["stop_id"])
    return [np.array([at[i] for i in v]) for v in on.values()]


def pieces(X):
    """Groups of lines you can get between by changing buses, as the timing counts a change."""
    n = len(X); up = list(range(n)); T = [cKDTree(x) for x in X]
    def top(a):
        while up[a] != a: a = up[a]
        return a
    for i in range(n):
        for j in range(i):
            if top(i) != top(j) and np.isfinite(T[i].query(X[j], distance_upper_bound=R.XFER)[0]).any(): up[top(i)] = top(j)
    g = defaultdict(list)
    for i in range(n): g[top(i)].append(i)
    return list(g.values())


def main(design, millions, out):
    t0 = time.time(); R.OUT = design; d = pickle.load(open(design, "rb")); R.setup(); O = {o["id"]: o for o in json.load(open("raw/whole/hrt.json"))["bg"]}; row = lambda o: [o is not None and (o["j45"] >= R.JOBS if k == "j45" else o[k] is not None and o[k] <= m) for k, m in zip([*R.NEED, "j45"], R.LIMIT / 60)]
    C["met"] = np.array([row(O.get(i)) for i in C["ids"]]).T; R.worth = B.worth; log = R.saved(design); q = R.at_money(log, millions); lines = [R.Line(l["xy"], l["t"], l["name"], l["path"]) for l in q["lines"]]; S = C["S"] = pickle.load(open("raw/whole/streets.pkl", "rb")); C["kind"] = {}; E = S["E"]
    for a, b, m, k in E: p = (int(a), int(b)); C["kind"][p] = min(C["kind"].get(p, 9), int(k))
    k = E[:, 3].astype(int); W, _ = ST.graph(S, np.maximum(E[:, 2], .1) * np.array(R.PACE)[k]); on = np.unique(E[k > 0][:, 0].astype(int)); tr = cKDTree(S["P"][on]); node = lambda P: on[tr.query(P)[1]]; over = harbor_stops(); T, X, V = R.timing(lines); joins = []; was = {id(l): SimpleNamespace(**l) for s in log for l in s["lines"]}; steps = [{**s, "lines": [was[id(l)] for l in s["lines"]]} for s in log if s["dollars"] <= q["dollars"]]
    def groups(ls): XY = [l.xy for l in ls] + over; G = [g for g in pieces(XY) if any(n < len(ls) for n in g)]; at = [np.vstack([XY[n] for n in g]) for g in G]; return G, at, [C["pop"][R.foot(cKDTree(x).query(C["cells"])[0]) <= 600].sum() for x in at]
    with Pool(4) as P:
        while True:
            G, at, people = groups(lines)
            if len(G) == 1: break
            _, i, j = min((cKDTree(at[j]).query(at[i])[0].min(), i, j) for i in range(len(G)) for j in range(len(G)) if i != j and (people[i], i) < (people[j], j)); dist, mate = cKDTree(at[j]).query(at[i]); u = int(dist.argmin()); ends = []
            for A, z in ((at[i], at[i][u]), (at[j], at[j][mate[u]])): A = A[np.hypot(*(A - z).T) < NEAR]; o = np.argsort(np.hypot(*(A - z).T)); ends.append(np.unique(node(A[np.unique(np.r_[o[:ENDS // 2], o[np.linspace(0, len(o) - 1, ENDS // 2).astype(int)]])])))
            got = [p for _, v in P.imap_unordered(R.paths, [(int(a), ends[1].tolist(), W) for a in ends[0]]) for p in v if len(p) > 1]; c = [l for p in got for l, m in [R.to_line(p)] if m > 300]; c = [l for l in c if all(np.isfinite(cKDTree(A).query(l.xy, distance_upper_bound=R.XFER)[0]).any() for A in (at[i], at[j]))]
            g = R.score((c, T, X, V)); b = int(np.argmin([l.cost - PRICE * v for l, v in zip(c, g)])); lines = lines + [c[b]]; joins.append(c[b]); T, X, V = R.timing(lines); print(f"{dist.min() / 1000:4.1f} km to {len([n for n in G[i] if n < len(lines)]):3d} lines, {people[i]:7.0f} people; {c[b].t[-1] / 60:3.0f} minutes, ${c[b].cost / 1e6:.2f}M", flush=True)
    for l in list(joins):
        rest = [k for k in lines if k is not l]; G, at, people = groups(rest); sides = [n for x, n in zip(at, people) if np.isfinite(cKDTree(x).query(l.xy, distance_upper_bound=R.XFER)[0]).any()]
        if len(sides) < 2 or l.cost - PRICE * R.score(([l], *R.timing(rest)))[0] > PRICE * min(sides): lines = rest; print(f"taken out: ${l.cost / 1e6:.2f}M for {min(sides):.0f} people")
    T, X, V = R.timing(lines); a, b, c = B.out_of_luck(T); steps.append(dict(lines=list(lines), dollars=sum(l.cost for l in lines), whole=R.whole(T), lost=a, needs=[], short=b, either=c)); G, at, people = groups(lines)
    print(f"{len(lines)} lines, ${steps[-1]['dollars'] / 1e6:.1f}M, of it ${sum(l.cost for l in lines if any(l is k for k in joins)) / 1e6:.1f}M for {sum(any(l is k for k in joins) for l in lines)} joins; whole week {100 * steps[-1]['whole']:.1f}, worse off {c:.0f}; still apart {sorted(map(int, people))[:-1]}; {time.time() - t0:.0f} s")
    R.OUT = out; R.save(steps); d = pickle.load(open(out, "rb")); d["joins"] = sorted(set(d["steps"][-1]["lines"]) - set(d["steps"][-2]["lines"])); pickle.dump(d, open(out, "wb")); print(f"{math.ceil(steps[-1]['dollars'] / 1e5) / 10:g}")


if __name__ == "__main__": main(sys.argv[1], float(sys.argv[2]), sys.argv[3])
