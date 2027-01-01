"""Could a bus get groceries to the part of Poplar Hall that parks and more frequent buses leave out?

Jason, 2027-01-01: "a bus wouldn't fix groceries? Really?" The front page had said it couldn't. What had been tried was today's
routes, run more often, and none of them enters the neighborhood: they all stay on Virginia Beach Boulevard and Military Highway.

So this adds one line that does. It starts on the creek side in the north (Red Mill Road), goes out Round Bay Road to the supermarket
at Virginia Beach Boulevard and Military Highway, then down Military Highway and along Poplar Hall Drive to the creek side in the south.
Streets are the City's. A stop about every 300 meters; the speed of route 23, the slowest local bus on
those roads (9.7 mph between 5 and 7 pm, stops included; route 20 makes 11.7). Every ten minutes both ways, seven days, 6 am to 10 pm.
Then reach/reach.py runs the week's test again for the neighborhood's squares with this line added: once with every other route every
ten minutes too, and once with the others left on today's timetable.
A ten-minute bus looks the same at each of that test's three departures, 20 minutes apart, so the line is tried at five offsets, and a square
passes only if it passes at the middle one. The test walks straight lines plus 30%, which a creek can fool, so the trip to the supermarket is
also timed from every home's own door along the streets: the walk to a stop, half the gap between buses, the ride, and the walk in. Left out: whether the streets suit a full-size bus, and where its stops would really go.

    python3 scripts/poplar_hall_bus.py   # from data/, about a minute; writes output/poplar_hall_bus.json
"""
import csv, json, math, os, statistics, subprocess, sys, tempfile
sys.path.insert(0, "scripts")
import numpy as np
from scipy.sparse.csgraph import dijkstra
import front_page as F
import poplar_hall as P
from poplar_hall_parks import Streets

MPH, EVERY, GAP, HOURS = 9.7, 600, 300, (6, 22)
STORE, ENDS = (771, 360), {"north": (-733, -472), "south": (-361, -799)}      # the supermarket, and the middles of the squares farthest out
LAYOVER, COST_H = 1.288, 125.58                                               # as scripts/ghent_buses.py: HRT, National Transit Database 2024
OFFSETS = (0, 120, 240, 360, 480)


def ll(p): return F.LAT + p[1] / F.K, F.LON + p[0] / (F.K * F.KX)


def line(S):
    """The line's stops, in order, as (street point, meters from the north end)."""
    at = lambda p: int(S.on[S.tree.query(p)[1]]); D, pre = dijkstra(S.net, directed=False, indices=at(STORE), return_predecessors=True)
    def to_store(n):
        out = []
        while n >= 0: out.append(n); n = pre[n]
        return out
    a, b = to_store(at(ENDS["north"])), to_store(at(ENDS["south"]))[::-1]; run = [(n, D[a[0]] - D[n]) for n in a] + [(n, D[a[0]] + D[n]) for n in b[1:]]
    L = run[-1][1]; shop = D[a[0]]; want = sorted({*np.linspace(0, shop, max(2, round(shop / GAP) + 1)), *np.linspace(shop, L, max(2, round((L - shop) / GAP) + 1))})
    thin = lambda way: [[round(float(v), 5) for v in ll(S.pts[n])] for n in way[::3] + way[-1:]]
    return [min(run, key=lambda r: abs(r[1] - w)) for w in want], shop, L, [thin(a[::-1]), thin(b)]


def feed(folder, stops, S, offset):
    v = MPH / 2.23694; w = lambda f, head, rows: csv.writer(open(f"{folder}/{f}.txt", "w", newline="")).writerows([head, *rows]); hms = lambda s: f"{int(s) // 3600:02d}:{int(s) // 60 % 60:02d}:{int(s) % 60:02d}"
    w("stops", ["stop_id", "stop_name", "stop_lat", "stop_lon"], [(i, i, *ll(S.pts[n])) for i, (n, _) in enumerate(stops)])
    w("calendar", ["service_id", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "start_date", "end_date"], [("all", *"1111111", "20260101", "20271231")])
    trips, times, L = [], [], stops[-1][1]
    for way in (0, 1):
        for k, t0 in enumerate(range(HOURS[0] * 3600 + offset, HOURS[1] * 3600, EVERY)):
            trips.append(("line", "all", f"{way}-{k}")); order = list(enumerate(stops))[::-1 if way else 1]
            for q, (i, (_, m)) in enumerate(order): t = hms(t0 + (L - m if way else m) / v); times.append((f"{way}-{k}", t, t, i, q + 1))
    w("trips", ["route_id", "service_id", "trip_id"], trips); w("stop_times", ["trip_id", "arrival_time", "departure_time", "stop_id", "stop_sequence"], times)


if __name__ == "__main__":
    lines = F.neighborhood()[4]; S = Streets(lines); stops, shop, L, route = line(S); here = [{k: b[k] for k in ("id", "lat", "lon", "pop")} for b in P.here]; people = sum(b["pop"] for b in here)
    cfg = json.load(open("output/reach_u/inplace_today.cfg.json")); got = {}
    with tempfile.TemporaryDirectory() as T:
        json.dump(here, open(f"{T}/here.json", "w")); jobs = []
        for o in OFFSETS:
            os.mkdir(f"{T}/{o}"); feed(f"{T}/{o}", stops, S, o); c = {**cfg, "origins": f"{T}/here.json", "dest": "raw/redraw/dest.json", "feeds": {**cfg["feeds"], "line": f"{T}/{o}"}}; json.dump(c, open(f"{T}/{o}.cfg", "w")); jobs.append(o)
        jobs = [(o, f) for f in (str(EVERY), "") for o in jobs]  # the other routes every ten minutes too, and then left on today's timetable
        for i in range(0, len(jobs), 4):
            ps = [subprocess.Popen([sys.executable, "-I", "reach/reach.py", f"{T}/{o}.cfg", f"{T}/{o}-{f}.json", "1"], env={**os.environ, "FREQ": f}, stdout=subprocess.DEVNULL) for o, f in jobs[i:i + 4]]
            assert all(p.wait() == 0 for p in ps)
        read = lambda f: {o: {b["id"]: b for b in json.load(open(f"{T}/{o}-{f}.json"))["bg"]} for o in OFFSETS}; got, alone = read(str(EVERY)), read("")
    before = {b["id"]: b for b in json.load(open("output/reach_u/redraw_todays_map_every_10.json"))["bg"]}; middle = lambda g: {b["id"]: {k: statistics.median(g[o][b["id"]][k] for o in OFFSETS) for k in (*P.RULE, "j45")} for b in here}; mid = middle(got); lone = middle(alone)
    left = [b for b in here if [k for k in P.short(before[b["id"]]) if k != "park"]]; still = {b["id"]: [k for k in P.short(mid[b["id"]]) if k != "park"] for b in here}
    # the same trip from each home's door, along the streets; the average wait, and the longest
    homes_at = np.array([(p.representative_point().x, p.representative_point().y) for p in F.neighborhood()[3]]); v = MPH / 2.23694; to = S.walk([n for n, _ in stops], homes_at); ride = np.array([abs(m - shop) / v for _, m in stops])
    door = min(stops, key=lambda q: abs(q[1] - shop))[0]; end = math.dist(S.pts[door], STORE); foot = (S.walk([door], homes_at)[0] + end) / 1.34; bus = (to / 1.34 + ride[:, None]).min(0) + end / 1.34
    t = {k: np.minimum(foot, bus + w) / 60 for k, w in (("average_wait", EVERY / 2), ("longest_wait", EVERY))}
    hours = 2 * L / (MPH / 2.23694) / 3600 * LAYOVER * (HOURS[1] - HOURS[0]) * 3600 / EVERY; homes = json.load(open("output/poplar_hall.json"))["households_that_rent"]["households"]
    out = dict(what="One bus line into Poplar Hall, every ten minutes, past the supermarket. See poplar_hall_bus.py.", line=dict(miles=round(L / 1609.34, 2), stops=len(stops), minutes_end_to_end=round(L / (MPH / 2.23694) / 60, 1), buses=math.ceil(2 * L / (MPH / 2.23694) * LAYOVER / EVERY)),
        left_out_before=dict(people=round(sum(b["pop"] for b in left)), percent=round(100 * sum(b["pop"] for b in left) / people, 1)),
        with_parks_and_the_line_but_todays_timetable_elsewhere=round(100 * sum(b["pop"] for b in here if not [k for k in P.short(lone[b["id"]]) if k != "park"]) / people, 1),
        with_parks_and_the_line=round(100 * sum(b["pop"] for b in here if not still[b["id"]]) / people, 1), worst_offset=min(round(100 * sum(b["pop"] for b in here if not [k for k in P.short(got[o][b["id"]]) if k != "park"]) / people, 1) for o in OFFSETS),
        squares_that_were_left_out=[dict(people=round(b["pop"]), groceries=dict(today=json_today[b["id"]]["grocery"], every_ten=before[b["id"]]["grocery"], with_the_line=mid[b["id"]]["grocery"], range=[min(got[o][b["id"]]["grocery"] for o in OFFSETS), max(got[o][b["id"]]["grocery"] for o in OFFSETS)]), library=mid[b["id"]]["library"], still_short_of=still[b["id"]]) for json_today in [{x["id"]: x for x in P.frame}] for b in left],
        along_the_streets=dict(homes=len(homes_at), walk_there_in_20_minutes=int((foot <= 1200).sum()), walk_or_this_line_in_20_minutes={k: int((x <= 20).sum()) for k, x in t.items()}, slowest_home_minutes={k: round(float(x.max()), 1) for k, x in t.items()}, farthest_walk_to_a_stop_m=round(float(to.min(0).max()))),
        cost=dict(bus_hours_a_year=round(hours * 365), dollars_a_year=round(hours * 365 * COST_H, -4), a_household=round(hours * 365 * COST_H / homes, -1), households=homes),
        route=route, squares=[[b["lat"], b["lon"], int(any(k != "park" for k in P.short(b)))] for b in P.here])
    assert out["with_parks_and_the_line_but_todays_timetable_elsewhere"] > 95
    json.dump(out, open("output/poplar_hall_bus.json", "w"), indent=1); print(json.dumps(out, indent=1))
