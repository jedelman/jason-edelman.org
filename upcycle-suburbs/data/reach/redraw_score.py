"""The redrawn network against today's, as reach.py timed them, in the two halves the front page tells.

  getting there   stores, pharmacies, clinics and congregations where they stand today
  staying open    the same, and a supermarket, pharmacy or clinic also wherever enough people live within a walk to keep one
                  (upcycle_in_place.py's rule), for the people here now and with homes on the strip malls ("centres")

Both take a park and a library close by as given, unless a line says "with today's parks". People living on bases are left out.
Losing a bus: people within a ten-minute walk of a weekday stop on today's map who wouldn't be within one of any stop on the new.

    python3 reach/redraw_score.py TAG_MILLIONS ...      # from data/, after redraw.py's feed and reach.py; no arguments: every result there is
"""
import os; os.environ["GROUND"] = "whole"                                 # the whole region (scripts/twin.py)
import json, os, pickle, sys
HERE = os.path.dirname(os.path.abspath(__file__)); DATA = os.path.normpath(os.path.join(HERE, "..")); sys.path[:0] = [HERE, os.path.join(DATA, "scripts")]; os.chdir(DATA)
import numpy as np
import upcycle_in_place as I

G = I.grid(); M, T = I.masks(G), I.thresholds(); WHERE_THEY_STAND = {k: 1e15 for k in T}; now = np.nan_to_num(G["pop"]).astype(float)


def score(name, homes=None):
    """Every result reach.py left for one network; homes names the result with homes on the strip malls, when that ran on a network of its own."""
    out = {}
    for level, f in (("today", f"raw/whole/{name}.json"), ("centres", f"raw/whole/{homes or 'centres_' + name}.json")):
        if not os.path.exists(f): continue
        R = json.load(open(f))["bg"]; pop = now if level == "today" else I.layouts(G)[0]["centres"]
        for half, t in (("getting_there", WHERE_THEY_STAND), ("staying_open", T)):
            e = I.evaluate(G, M, t, pop, R, True); out[f"{half}_{level}"] = dict(whole_week=round(100 * e["every_need"], 1), need={k: round(100 * v, 1) for k, v in e["need"].items()}, by_city={k: round(100 * v["every_need"], 1) for k, v in e["by_city"].items()})
        if level != "today": out[f"staying_open_{level}"]["people_here_now"] = round(100 * I.evaluate(G, M, T, pop, R, True, now)["every_need"], 1)   # the rest are newcomers, who'd live beside the new stores
        if level == "today": out["with_todays_parks"] = round(100 * I.evaluate(G, M, WHERE_THEY_STAND, pop, R, False)["every_need"], 1)
    return out


def worse_off(name, first=None, homes=False):
    """People off the bases who have something on today's buses, as they run now, that they wouldn't have on the redrawn ones: a stop within a ten-minute walk, or one of the week's places in time.
    homes counts it a second time with the stores, pharmacies and clinics that would open within a walk once there are homes on the strip malls.
    first names an earlier map: then also how many of the people it left worse off could do the whole week, on today's buses, on that map and on this one."""
    import csv
    from scipy.spatial import cKDTree
    import redraw as R
    if "had" not in R.C: R.setup()
    def no_stop(d): at = [R.ST.xy(float(r["stop_lat"]), float(r["stop_lon"])) for q in (d, "harbor") for r in csv.DictReader(open(f"raw/whole/{q}/stops.txt"))]; return R.C["had"] & (R.foot(cKDTree(at).query(R.C["cells"])[0]) > 600)
    def met(f):
        B = {o["id"]: o for o in json.load(open(f"raw/whole/{f}.json"))["bg"]}; rule = {k: v for k, v in I.RULE.items() if k != "library"}
        return np.array([[B[i][k] is not None and B[i][k] <= v for k, v in rule.items()] + [B[i]["j45"] >= I.JOBS] if i in B else [False] * (len(rule) + 1) for i in R.C["ids"]])
    a, b, far = met("hrt"), met(name), no_stop(name); short = (a & ~b).any(1); w = R.C["pop"]; n = lambda m: int(round(float(w[m].sum()), -2)); out = dict(lose_their_stop=n(far), lose_a_place=n(short), either=n(far | short), could_do_the_week_and_couldnt=n(a.all(1) & ~b.all(1)))
    if homes:                                                            # each square's share of people with one opening in their walk
        W = I.walkshed(I.layouts(G)[0]["centres"]); rule = [k for k in I.RULE if k != "library"]; left = np.zeros(len(w))
        for i in np.where(short & ~far)[0]:
            y, x = (int(q) * I.AGG for q in R.C["ids"][i].split("_")); q = (slice(y, y + I.AGG), slice(x, x + I.AGG)); p = now[q]; lost = [rule[j] if j < len(rule) else "jobs" for j in np.where(a[i] & ~b[i])[0]]
            still = np.zeros(p.shape, bool)
            for k in lost: still |= W[q] < T.get(k, 1e15)
            left[i] = (p * still).sum() / max(p.sum(), 1e-9)
        out["either_once_new_stores_open"] = int(round(float((w * np.where(far, 1, left)).sum()), -2))
    if first:
        c = met(first); them = no_stop(first) | (a & ~c).any(1); week = lambda m: round(100 * float(w[them & m.all(1)].sum() / w[them].sum()), 1); out["the_people_the_first_lines_leave_worse_off"] = dict(people=n(them), whole_week_today=week(a), on_the_first_lines=week(c), on_this_map=week(b))
    return out


def crossings():
    """What today's buses across the harbor cost a year, as they run now: the redrawn lines don't cross it, so these are kept on top.
    Williamsburg's buses and Suffolk's are priced with the same arithmetic, so today's total covers the same ground as the redrawn map."""
    out, every = hours("feed"); _, wata = hours("wata"); _, suffolk = hours("suffolk"); usd = lambda h: round(h * 1.288 * 125.58 / 1e6, 2)
    return dict(millions_a_year=usd(sum(out.values())), by_route={k: usd(v) for k, v in out.most_common() if v}, all_of_hrt_on_this_arithmetic=usd(every), all_of_williamsburgs_on_this_arithmetic=usd(wata), all_of_suffolks_on_this_arithmetic=usd(suffolk))


def hours(feed):
    """Bus hours a year in one timetable: each route's trips across the harbor, and every trip."""
    import csv, collections, datetime
    rows = lambda n: csv.DictReader(open(f"raw/gtfs/{feed}/{n}", encoding="utf-8-sig")); days = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")
    extra = collections.defaultdict(set); [extra[c["service_id"], c["date"]].add(c["exception_type"]) for c in rows("calendar_dates.txt")]; cal = list(rows("calendar.txt")); times = collections.Counter()
    for d, n in (("20261209", 5), ("20261212", 1), ("20261213", 1)):
        k = days[datetime.datetime.strptime(d, "%Y%m%d").weekday()]
        on = {c["service_id"] for c in cal if c[k] == "1" and c["start_date"] <= d <= c["end_date"]}
        for i in on | {i for i, q in extra if q == d}:                   # Williamsburg lists its services by date alone
            x = extra.get((i, d), ())
            if "1" in x or i in on and "2" not in x: times[i] += n
    north = {r["stop_id"]: float(r["stop_lat"]) > 36.985 or float(r["stop_lat"]) > 36.93 and float(r["stop_lon"]) < -76.36 for r in rows("stops.txt")}; trips = {r["trip_id"]: r for r in rows("trips.txt")}; T = collections.defaultdict(list)
    for r in rows("stop_times.txt"):
        if r["departure_time"]: h, m, q = map(int, r["departure_time"].split(":")); T[r["trip_id"]].append((h + m / 60 + q / 3600, north[r["stop_id"]]))
    name = {r["route_id"]: r["route_short_name"] for r in rows("routes.txt")}; out = collections.Counter(); every = 0
    for t, v in T.items():
        q = (max(v)[0] - min(v)[0]) * times[trips[t]["service_id"]] * 365 / 7; every += q
        if len({x[1] for x in v}) == 2: out[name[trips[t]["route_id"]]] += q
    return out, every


def every_ten():
    """What today's routes would cost a year with a run every ten minutes, all three agencies: reach.py's own rule (a run every 600 seconds from a stop pattern's first run to its last, where
    there isn't one already), priced like everything else. For Hampton Roads Transit alone it gives the $475 million upcycle_in_place.py's bus_cost() does."""
    import bisect, csv, collections, datetime
    out = {}; sec = lambda t: sum(int(x) * k for x, k in zip(t.split(":"), (3600, 60, 1)))
    for name, feed in (("hrt", "feed"), ("williamsburgs", "wata"), ("suffolks", "suffolk")):
        rows = lambda n: list(csv.DictReader(open(f"raw/gtfs/{feed}/{n}", encoding="utf-8-sig"))); cal, extra, trips = rows("calendar.txt"), rows("calendar_dates.txt"), rows("trips.txt"); S = collections.defaultdict(list); total = 0
        for r in rows("stop_times.txt"):
            if r["departure_time"]: S[r["trip_id"]].append((int(r["stop_sequence"]), r["stop_id"], sec(r["arrival_time"] or r["departure_time"]), sec(r["departure_time"])))
        for d, n in (("20261209", 255), ("20261212", 52), ("20261213", 58)):
            on = {c["service_id"] for c in cal if c[datetime.datetime.strptime(d, "%Y%m%d").strftime("%A").lower()] == "1" and c["start_date"] <= d <= c["end_date"]}
            for c in extra:
                if c["date"] == d: (on.add if c["exception_type"] == "1" else on.discard)(c["service_id"])
            pat = collections.defaultdict(list)
            for t in trips:
                if t["service_id"] in on and len(S[t["trip_id"]]) > 1: q = sorted(S[t["trip_id"]]); pat[tuple(x[1] for x in q)].append((q[0][3], q[-1][2] - q[0][3]))
            for v in pat.values():
                v.sort(); go = [x[0] for x in v]; new = 0
                for t0 in range(go[0], go[-1] + 1, 600): j = bisect.bisect_left(go, t0 - 300); new += not (j < len(go) and abs(go[j] - t0) < 300)
                total += n * (sum(x[1] for x in v) + new * sorted(x[1] for x in v)[len(v) // 2])
        out[name] = round(total / 3600 * 1.288 * 125.58 / 1e6, 1)
    return dict(out, millions_a_year=round(sum(out.values()), 1))


def keep(name, result):
    """The minutes front_page.py draws from, square by square, small enough for the repo: output/reach_whole/NAME.json."""
    want = ("id", "grocery", "pharmacy", "clinic", "library", "worship", "travel", "park", "j45"); d = json.load(open(f"raw/whole/{result}.json"))
    json.dump(dict(what=f"Minutes on foot or by bus to the nearest of each, and jobs within 45 minutes, for each 400 m square: reach.py's {result}.", bg=[{k: b[k] for k in want} for b in d["bg"]]), open(f"output/reach_whole/{name}.json", "w"), separators=(",", ":"))


def network(design, millions):
    """The chosen size out of redraw.py's design: its lines on the map, its buses, and who has a stop within a ten-minute walk."""
    from shapely.geometry import LineString
    import redraw as R
    d = pickle.load(open(design, "rb")); P = pickle.load(open("raw/whole/streets.pkl", "rb"))["P"]; cost = lambda q: sum(d["lines"][i]["cost"] for i in q["lines"]) / 1e6
    size = [(round(cost(q), 1), q) for q in d["steps"]]; usd, q = max((z for z in size if z[0] <= millions), key=lambda z: z[0]); lines = [d["lines"][i] for i in q["lines"] if d["lines"][i]["cost"]]; out = []; miles = []
    for l in lines:
        xy = np.asarray(P[np.asarray(l["path"]).astype(int)] if l["path"] is not None else l["xy"]); miles.append(np.hypot(*np.diff(xy, axis=0).T).sum() / 1609.34)
        out.append([[round(x / R.KX, 4), round(y / R.KY, 4)] for x, y in LineString(xy).simplify(25).coords])
    R.setup(); had = R.C["had"]; near = np.full(len(had), 1e9)
    from scipy.spatial import cKDTree
    near = R.foot(cKDTree(np.vstack([l["xy"] for l in (d["lines"][i] for i in q["lines"])])).query(R.C["cells"])[0]) <= 600; w = R.C["pop"]; n = lambda m: int(round(float(w[m].sum()), -3))
    joins = [l["cost"] / 1e6 for l in lines if l["name"] == "join"]
    return dict(millions_a_year=usd, lines=len(lines), first_lines=len(d["steps"][0]["lines"]), joins=dict(lines=len(joins), millions_a_year=round(sum(joins), 1)), median_miles=round(float(np.median(miles)), 1), buses_out=int(sum(np.ceil(2.2 * l["t"][-1] / R.EVERY) for l in lines)),
                a_stop_within_ten_minutes=dict(today=n(had), redrawn=n(near), lose_theirs=n(had & ~near), gain_one=n(near & ~had), of=int(round(float(w.sum()), -3))),
                sizes=[dict(millions=m, lines=len(z["lines"]), whole_week=round(100 * z["whole"], 1), lose_their_stop=int(round(z["lost"], -3))) for m, z in size[::5]]), out


if __name__ == "__main__":
    a = sys.argv[1:]
    if a and a[0] == "write":                                            # write DESIGN.pkl MILLIONS RESULT, the same three for the network with homes on the strip malls, the same three for the first lines, before bring_back.py, and both maps' results with another set of departure times
        net, lines = network(a[1], float(a[2])); homes = json.load(open("output/car_cost_frame_whole.json"))["households"]; over = crossings(); total = net["millions_a_year"] + over["millions_a_year"]
        out = dict(rules=__doc__, households=round(homes), network=net, kept_across_the_harbor=over, dollars_a_household=round(total * 1e6 / homes), todays_dollars_a_household=round(sum(over[f"all_of_{k}_on_this_arithmetic"] for k in ("hrt", "williamsburgs", "suffolks")) * 1e6 / homes),
                   todays_map=dict(todays_timetable=score("hrt"), every_ten_minutes=score("hrt_every10"), every_ten_minutes_costs=every_ten()), redrawn=score(a[3], a[6]), lines=lines)
        one, _ = network(a[7], float(a[8])); out["the_first_lines"] = dict(lines=one["lines"], millions_a_year=one["millions_a_year"], whole_week=score(a[9])["getting_there_today"]["whole_week"], worse_off=worse_off(a[9])); out["worse_off"] = worse_off(a[3], a[9]); out["worse_off_with_homes"] = worse_off(a[6], a[9], True)      # with homes: no credit for the stores that would open beside them
        out["other_departure_times"] = dict(whole_week=score(a[10])["getting_there_today"]["whole_week"], worse_off=worse_off(a[10])["either"])
        if len(a) > 11: out["other_departure_times_with_homes"] = dict(score(a[3], a[11])["staying_open_centres"], worse_off=worse_off(a[11], None, True))
        more = float(I.layouts(G)[0]["centres"][~M["mil"]].sum() / now[~M["mil"]].sum()); n2, out["lines_with_homes"] = network(a[4], float(a[5])); n2.pop("a_stop_within_ten_minutes"); out["network_with_homes"] = dict(n2, households=round(homes * more), dollars_a_household=round((n2["millions_a_year"] + over["millions_a_year"]) * 1e6 / (homes * more)))
        keep("redraw_today", "hrt"); keep("redraw_new", a[3]); keep("redraw_new_centres", a[6])
        json.dump(out, open("output/redraw.json", "w"), separators=(",", ":")); print({k: v for k, v in out.items() if k not in ("lines", "lines_with_homes", "rules")})
    else:
        for f in a or sorted(q[:-5] for q in os.listdir("raw/whole") if q.endswith(".json") and not q.startswith(("dest", "some", "centres"))):
            s = score(f); print(f, {k: (v["whole_week"] if isinstance(v, dict) else v) for k, v in s.items()}, s["getting_there_today"]["by_city"], s["getting_there_today"]["need"])
