"""Car-free Ghent: what the bus schedule would need.

Jason, 12-13: "Let's look at a car free Ghent , what do we need to change in the bus schedule?"

Ghent is the pilot's two civic leagues (Ghent Neighborhood League, Ghent Square Community Association), as
pilots_norfolk.py has it. Its residents are the 2020 census blocks whose interior point is inside them.

  1. today      the HRT routes with a stop within 800 m of a Ghent block (reach.py's walk to a stop), the share of
                Ghent's residents within 400 m and 800 m of each, and how often each runs past Ghent by day and hour
                (the busiest Ghent stop in each direction), with first and last departures
  2. the trips  where Ghent's workers work (LODES 2024, all jobs, home block in Ghent) and how far that is
  3. routed     reach.py from every Ghent block: those workers' jobs within 30/45/60 minutes at the morning peak, and
                the needs at their hours. Today; Ghent's own buses (the local routes with a stop within 800 m of at least
                half its residents) every 15 or 10 minutes; those plus the edge (Granby and Chesapeake Blvd on
                Monticello, and the Tide) every 10; and every route every 10 minutes (the citywide upper bound)
  4. the cost   timetable hours added, route by route, whole routes, x 1.288 for layovers x $125.58 an hour for a bus
                and $492.71 for the Tide, as infill_norfolk_money.py and reach/rail_cost.py; a year is 255 weekdays,
                52 Saturdays, 58 Sundays and holidays

Run from data/: python3 scripts/ghent_buses.py [--route]   (--route reruns reach.py; slow)
"""
import bisect, collections, csv, datetime, gzip, json, math, os, subprocess, sys
import numpy as np
from shapely.geometry import shape
from shapely.ops import unary_union
from shapely import contains_xy

DATA = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(DATA, "output")
R = os.path.join(OUT, "reach_u")
FEED = os.path.join(DATA, "raw/gtfs/feed")
DATES = {"weekday": "2026-12-09", "saturday": "2026-12-12", "sunday": "2026-12-13"}
DAYS = {"weekday": 255, "saturday": 52, "sunday": 58}
LAYOVER, COST_H, TIDE_H = 1.288, 125.58, 492.71      # HRT bus and the Tide, NTD 2024, as reach/rail_cost.py
GHENT = ["Ghent Neighborhood League", "Ghent Square Community Association"]
# GHENT_AREA=gnl cuts Ghent to the Ghent Neighborhood League alone, the pilot Jason chose (12-15: "Start with the GNL"),
# and tags the Ghent scripts' outputs (ghent_curbs, ghent_aerial, ghent_rent) "_gnl" so the two-league files stay as they are.
AREA = os.environ.get("GHENT_AREA", "")
if AREA == "gnl":
    GHENT = ["Ghent Neighborhood League"]
AREA_TAG = f"_{AREA}" if AREA else ""
SHORT_M = 3000                       # a short turn: the extra runs go no further than 3 km from Ghent's centre
BIKE = {"bike": 15.0, "e-bike": 20.0}   # km/h on the road; the road is 1.3 x the straight line, as reach.py's walk
HOURS = {"weekday": [("6-7 am", 6), ("7-9 am", 7), ("noon", 12), ("5-6 pm", 17), ("8 pm", 20), ("10 pm", 22)],
         "saturday": [("noon", 12), ("8 pm", 20)], "sunday": [("10 am", 10), ("8 pm", 20)]}


def dist(a, b):
    return math.hypot((a[0] - b[0]) * 111195, (a[1] - b[1]) * 111195 * math.cos(math.radians((a[0] + b[0]) / 2)))


def secs(t):
    h, m, s = map(int, t.split(":")); return h * 3600 + m * 60 + s


def clock(s):
    return f"{s // 3600 % 24}:{s // 60 % 60:02d}" + (" (next day)" if s >= 86400 else "")


def ghent_blocks():
    g = json.load(open(os.path.join(DATA, "raw/civic_leagues.geojson")))
    poly = unary_union([shape(f["geometry"]) for f in g["features"] if f["properties"]["LEAGUE"] in GHENT])
    B = []
    for r in csv.DictReader(open(os.path.join(DATA, "raw/census_blocks_2020.csv"))):
        la, lo = float(r["INTPTLAT"]), float(r["INTPTLON"])
        B.append((r["GEOID"], la, lo, int(r["POP100"]), int(r["HU100"])))
    la = np.array([b[1] for b in B]); lo = np.array([b[2] for b in B])
    inside = contains_xy(poly, lo, la)
    return [b for b, i in zip(B, inside) if i], poly


def timetable():
    rd = lambda n: list(csv.DictReader(open(os.path.join(FEED, n), encoding="utf-8-sig")))
    stops = {r["stop_id"]: (float(r["stop_lat"]), float(r["stop_lon"]), r["stop_name"]) for r in rd("stops.txt") if r.get("stop_lat")}
    routes = {r["route_id"]: (r["route_short_name"], r["route_long_name"], r["route_type"]) for r in rd("routes.txt")}
    st = collections.defaultdict(list)
    for r in rd("stop_times.txt"):
        if r["departure_time"]:
            st[r["trip_id"]].append((int(r["stop_sequence"]), r["stop_id"], secs(r["arrival_time"]), secs(r["departure_time"])))
    cal, cd, trips = rd("calendar.txt"), rd("calendar_dates.txt"), rd("trips.txt")
    day_trips = {}
    for day, ds in DATES.items():
        D = datetime.date.fromisoformat(ds); ymd = D.strftime("%Y%m%d"); wd = D.strftime("%A").lower()
        act = {r["service_id"] for r in cal if r[wd] == "1" and r["start_date"] <= ymd <= r["end_date"]}
        for r in cd:
            if r["date"] == ymd:
                (act.add if r["exception_type"] == "1" else act.discard)(r["service_id"])
        day_trips[day] = [(t["route_id"], t["direction_id"], sorted(st[t["trip_id"]])) for t in trips
                          if t["service_id"] in act and t["trip_id"] in st]
    return stops, routes, day_trips


def added_hours(day_trips, route_ids, freq, rate=COST_H, inside=None):
    """reach.py's FREQ rule on these routes only: timetable hours a day, now and with a run every `freq` seconds.
    With `inside` (stop_id -> bool), the added runs are short turns: only their time between two stops inside counts."""
    out = {}
    for day, T in day_trips.items():
        pat = collections.defaultdict(list)
        for rid, _, rows in T:
            if rid in route_ids:
                pat[tuple(x[1] for x in rows)].append(([x[2] for x in rows], [x[3] for x in rows]))
        now = new = 0.0
        for key, ts in pat.items():
            ts.sort(key=lambda t: t[1][0])
            w = [t[0][-1] - t[1][0] for t in ts]
            now += sum(w); new += sum(w)
            if len(key) > 1 and freq:
                have = [t[1][0] for t in ts]; add = 0
                for t0 in range(ts[0][1][0], ts[-1][1][0] + 1, freq):
                    j = bisect.bisect_left(have, t0 - freq // 2)
                    if j < len(have) and abs(have[j] - t0) < freq // 2:
                        continue
                    add += 1
                mid = sorted(ts, key=lambda t: t[0][-1] - t[1][0])[len(ts) // 2]
                if inside is None:
                    new += add * (mid[0][-1] - mid[1][0])
                else:
                    a, d = mid
                    new += add * sum(a[i + 1] - d[i] for i in range(len(key) - 1) if inside(key[i]) and inside(key[i + 1]))
        out[day] = {"now": now / 3600, "new": new / 3600}
    year = {k: sum(out[d][k] * DAYS[d] for d in DAYS) for k in ("now", "new")}
    return {"timetable_hours_a_day": out, "a_year_dollars_now": year["now"] * LAYOVER * rate,
            "a_year_dollars_new": year["new"] * LAYOVER * rate,
            "a_year_dollars_added": (year["new"] - year["now"]) * LAYOVER * rate,
            "revenue_hours_added_a_year": (year["new"] - year["now"]) * LAYOVER}


def by_direction(T, route_ids):
    """Each direction of each route: every run's departure from its first stop, and the length of a typical run of the
    direction's main pattern (the stop sequence it runs most)."""
    D = collections.defaultdict(list)
    for rid, dr, rows in T:
        if rid in route_ids and len(rows) > 1: D[(rid, dr)].append(rows)
    out = {}
    for k, runs in D.items():
        main = collections.Counter(tuple(x[1] for x in r) for r in runs).most_common(1)[0][0]
        lens = sorted(r[-1][2] - r[0][3] for r in runs if tuple(x[1] for x in r) == main)
        out[k] = (sorted(r[0][3] for r in runs), lens[len(lens) // 2])
    return out


def span_hours(day_trips, route_ids, freq, rate=COST_H, start=6 * 3600, end=24 * 3600):
    """Runs added to stretch each route direction's day to start..end, a run every `freq` seconds in the new hours,
    each as long as the direction's main pattern. Dollars a year."""
    tot = {}
    for day, T in day_trips.items():
        h = 0.0
        for (rid, dr), (deps, L) in by_direction(T, route_ids).items():
            n = max(0, (deps[0] - start) // freq) + max(0, (end - deps[-1]) // freq)
            h += n * L / 3600
        tot[day] = h
    return sum(tot[d] * DAYS[d] for d in DAYS) * LAYOVER * rate


def route_level_hours(day_trips, route_ids, freq, rate=COST_H):
    """The FREQ rule by route direction instead of by stop pattern: a run every `freq` seconds across the direction's
    own span, each added run as long as the main pattern's. reach.py fills every pattern, variants included, so its
    count is the higher one. Dollars added a year."""
    tot = {}
    for day, T in day_trips.items():
        h = 0.0
        for (rid, dr), (have, L) in by_direction(T, route_ids).items():
            add = 0
            for t0 in range(have[0], have[-1] + 1, freq):
                j = bisect.bisect_left(have, t0 - freq // 2)
                if j < len(have) and abs(have[j] - t0) < freq // 2: continue
                add += 1
            h += add * L / 3600
        tot[day] = h
    return sum(tot[d] * DAYS[d] for d in DAYS) * LAYOVER * rate


def main():
    blocks, poly = ghent_blocks()
    people = sum(b[3] for b in blocks)
    pts = [(b[1], b[2], b[3]) for b in blocks if b[3] > 0]
    stops, routes, day_trips = timetable()
    # 1. the routes within a walk of Ghent's residents
    near = {}
    for sid, (la, lo, nm) in stops.items():
        d = min(dist((la, lo), (a, b)) for a, b, _ in pts)
        if d <= 800: near[sid] = d
    serve = collections.defaultdict(set)
    for day, T in day_trips.items():
        for rid, dr, rows in T:
            for _, sid, a, d in rows:
                if sid in near: serve[rid].add(sid)
    R1 = {}
    for rid, ss in sorted(serve.items(), key=lambda kv: routes[kv[0]][0]):
        within = lambda m: sum(p for a, b, p in pts if any(dist((a, b), stops[s][:2]) <= m for s in ss)) / people
        per = {}
        for day, T in day_trips.items():
            runs = [(dr, rows) for r, dr, rows in T if r == rid]
            dirs = {}
            for dr in sorted({x[0] for x in runs}):
                # the Ghent stop this direction passes most often
                c = collections.Counter(sid for d2, rows in runs if d2 == dr for _, sid, _, _ in rows if sid in ss)
                if not c: continue
                s0 = c.most_common(1)[0][0]
                deps = sorted(d for d2, rows in runs if d2 == dr for _, sid, _, d in rows if sid == s0)
                byh = collections.Counter(d // 3600 for d in deps)
                gaps = {lab: (60 / byh[h] if byh[h] else None) for lab, h in HOURS[day]}
                if day == "weekday": gaps["7-9 am"] = (120 / (byh[7] + byh[8]) if byh[7] + byh[8] else None)
                dirs[dr] = {"stop": stops[s0][2], "runs": len(deps), "first": clock(deps[0]), "last": clock(deps[-1]),
                            "minutes_between_runs_by_hour": {k: (round(v) if v else None) for k, v in gaps.items()}}
            per[day] = dirs
        R1[rid] = {"route": routes[rid][0].lstrip("0"), "name": routes[rid][1], "type": routes[rid][2],
                   "ghent_residents_within_400_m": round(within(400), 3), "within_800_m": round(within(800), 3),
                   "service": per}
    # 2. where Ghent's workers work
    home = {b[0] for b in blocks}
    LB = {r["block"]: (float(r["lat"]), float(r["lon"])) for r in csv.DictReader(open(os.path.join(DATA, "raw/lodes_blocks.csv")))}
    for r in csv.DictReader(open(os.path.join(DATA, "raw/census_blocks_2020.csv"))):
        LB.setdefault(r["GEOID"], (float(r["INTPTLAT"]), float(r["INTPTLON"])))
    work = collections.Counter(); missing = 0
    with gzip.open(os.path.join(DATA, "raw/lodes24/va_od_main_JT00_2024.csv.gz"), "rt") as fh:
        for r in csv.DictReader(fh):
            if r["h_geocode"] in home:
                if r["w_geocode"] in LB: work[r["w_geocode"]] += int(r["S000"])
                else: missing += int(r["S000"])
    workers = sum(work.values())
    cen = (sum(a * p for a, b, p in pts) / people, sum(b * p for a, b, p in pts) / people)
    bands = [(0, 2), (2, 5), (5, 10), (10, 20), (20, 40), (40, 1e9)]
    dkm = {w: dist(cen, LB[w]) / 1000 for w in work}
    by_band = {f"{a}-{b if b < 1e9 else ''} km": round(sum(n for w, n in work.items() if a <= dkm[w] < b) / workers, 3) for a, b in bands}
    county = collections.Counter()
    NAMES = {"51710": "Norfolk", "51810": "Virginia Beach", "51550": "Chesapeake", "51740": "Portsmouth", "51800": "Suffolk",
             "51650": "Hampton", "51700": "Newport News"}
    for w, n in work.items(): county[NAMES.get(w[:5], "elsewhere in Virginia")] += n
    tract = collections.Counter()
    for w, n in work.items(): tract[w[:11]] += n
    top = []
    for t, n in tract.most_common(12):
        ws = [w for w in work if w[:11] == t]
        la = sum(LB[w][0] * work[w] for w in ws) / n; lo = sum(LB[w][1] * work[w] for w in ws) / n
        top.append({"tract": t, "workers": n, "share": round(n / workers, 3), "lat": round(la, 5), "lon": round(lo, 5),
                    "km": round(dist(cen, (la, lo)) / 1000, 1)})
    json.dump([dict(id=b[0], lat=b[1], lon=b[2], pop=b[3]) for b in blocks if b[3] > 0], open(os.path.join(R, "orig_ghent.json"), "w"))
    json.dump([[LB[w][0], LB[w][1], n] for w, n in work.items()], open(os.path.join(R, "jobs_ghent_workers.json"), "w"))
    # 3. routed
    local = sorted(rid for rid, v in R1.items() if v["within_800_m"] >= 0.5 and v["type"] == "3")
    edge = sorted(rid for rid, v in R1.items() if v["within_800_m"] >= 0.25 and rid not in local and not v["name"].upper().startswith("757"))
    cfg = {"name": "Ghent", "fips": ["51710"], "cenpop": ["raw/cenpop/CenPop2020_Mean_BG51.txt"], "feeds": {"hrt": "raw/gtfs/feed"},
           "lodes": ["raw/lodes24/va_wac_S000_JT00_2024.csv.gz"], "dest": "raw/reach/dest/51710.json", "dates": DATES,
           "origins": "output/reach_u/orig_ghent.json", "jobs": "output/reach_u/jobs_ghent_workers.json"}
    json.dump(cfg, open(os.path.join(R, "ghent.cfg.json"), "w"))
    json.dump(dict(cfg, name="Ghent, Aim for 100's network", feeds={"hrt": "raw/gtfs/feed", "new": "output/reach_u/gtfs_hundred_five"}),
              open(os.path.join(R, "ghent_hundred.cfg.json"), "w"))
    runs = {"today": {}, "ghent_buses_every_15": {"FREQ": "900", "FREQ_ROUTES": ",".join(local)},
            "ghent_buses_every_10": {"FREQ": "600", "FREQ_ROUTES": ",".join(local)},
            "ghent_and_edge_every_10": {"FREQ": "600", "FREQ_ROUTES": ",".join(local + edge)},
            "every_route_every_10": {"FREQ": "600"},
            "aim_for_100_network": {"FREQ": "900", "CFG": "ghent_hundred.cfg.json"}}
    if "--route" in sys.argv:
        for k, env in runs.items():
            env = dict(env); c = env.pop("CFG", "ghent.cfg.json")
            e = dict(os.environ, OMP_NUM_THREADS="2", OPENBLAS_NUM_THREADS="2", **env)
            subprocess.run([sys.executable, "-I", "reach/reach.py", os.path.join(R, c), os.path.join(R, f"ghent_{k}.json"), "4"],
                           cwd=DATA, env=e, check=True)
    routed = {}
    needs = ["grocery", "pharmacy", "clinic", "library", "worship", "travel", "childcare", "school"]
    for k in runs:
        p = os.path.join(R, f"ghent_{k}.json")
        if not os.path.exists(p): continue
        G = json.load(open(p)); bg = G["bg"]; P = sum(o["pop"] for o in bg)
        wavg = lambda f: sum(o["pop"] * f(o) for o in bg) / P
        routed[k] = {"workers_jobs_within_30_minutes": round(wavg(lambda o: o["j30"]) / workers, 3),
                     "within_45": round(wavg(lambda o: o["j45"]) / workers, 3),
                     "within_60": round(wavg(lambda o: o["j60"]) / workers, 3),
                     "median_minutes_to": {n: round(float(np.median(np.repeat([o[n] for o in bg if o.get(n) is not None],
                                                                              [max(1, int(o["pop"])) for o in bg if o.get(n) is not None]))), 1)
                                           for n in needs if any(o.get(n) is not None for o in bg)}}
    rate = lambda rid: TIDE_H if R1[rid]["type"] == "0" else COST_H
    by_route = {R1[rid]["route"]: {f"every_{m}": added_hours(day_trips, {rid}, m * 60, rate(rid))["a_year_dollars_added"] for m in (15, 10)}
                for rid in local + edge}
    zone = lambda sid: sid in stops and dist(cen, stops[sid][:2]) <= SHORT_M
    short = {R1[rid]["route"]: added_hours(day_trips, {rid}, 600, rate(rid), zone)["a_year_dollars_added"] for rid in local}
    bikes = {}
    for b, kmh in BIKE.items():
        reach_km = {m: kmh * m / 60 / 1.3 for m in (20, 30, 45)}
        bikes[b] = {f"workers_jobs_within_{m}_minutes": round(sum(p * sum(n for w, n in work.items() if dist((a, c), LB[w]) / 1000 <= km)
                                                                   for a, c, p in pts) / people / workers, 3) for m, km in reach_km.items()}
    # the routes' reach beyond Ghent: Norfolk's residents within 800 m of a stop of Ghent's buses
    allb = [(float(r["INTPTLAT"]), float(r["INTPTLON"]), int(r["POP100"])) for r in csv.DictReader(open(os.path.join(DATA, "raw/census_blocks_2020.csv")))
            if r["GEOID"][:5] == "51710" and int(r["POP100"]) > 0]
    lstops = [stops[s][:2] for rid in local for day, T in day_trips.items() for r, dr, rows in T if r == rid for _, s, _, _ in rows]
    lstops = list(set(lstops))
    grid = collections.defaultdict(list)
    for la, lo in lstops: grid[(int(la * 100), int(lo * 100))].append((la, lo))
    def served(la, lo):
        gx, gy = int(la * 100), int(lo * 100)
        return any(dist((la, lo), q) <= 800 for dx in (-1, 0, 1) for dy in (-1, 0, 1) for q in grid.get((gx + dx, gy + dy), []))
    along = sum(p for la, lo, p in allb if served(la, lo))
    span_cost = {R1[rid]["route"]: span_hours(day_trips, {rid}, 600, rate(rid)) for rid in local + ["800"] if rid in R1}
    lvl = {R1[rid]["route"]: {f"every_{m}": route_level_hours(day_trips, {rid}, m * 60, rate(rid)) for m in (15, 10)} for rid in local + edge}
    cost = {"route_by_route_added_a_year": by_route,
            "by_route_direction_instead_of_pattern": {"by_route": lvl,
                                                      "ghent_buses_every_15": sum(lvl[R1[r]["route"]]["every_15"] for r in local),
                                                      "ghent_buses_every_10": sum(lvl[R1[r]["route"]]["every_10"] for r in local)},
            "span_6am_to_midnight_every_day_at_10_minutes": {"by_route": span_cost, "ghent_buses": sum(v for k, v in span_cost.items() if k != "800"),
                                                              "the_tide": span_cost.get("800")},
            "norfolk_residents_within_800_m_of_ghents_buses_2020": along,
            "short_turns_within_3_km_every_10": {"by_route": short, "ghent_buses": sum(short.values())},
            "ghent_buses_every_15": sum(by_route[R1[r]["route"]]["every_15"] for r in local),
            "ghent_buses_every_10": sum(by_route[R1[r]["route"]]["every_10"] for r in local),
            "ghent_and_edge_every_10": sum(by_route[R1[r]["route"]]["every_10"] for r in local + edge)}
    # the span: where today's runs stop short of a 6 am to midnight day, seven days a week
    span = {}
    for rid in local + edge:
        sv = R1[rid]["service"]; short = {}
        for day, dd in sv.items():
            for dr, x in dd.items():
                f0, l0 = x["first"], x["last"]
                fh = int(f0.split(":")[0]); lh = int(l0.split(":")[0]) + (24 if "next day" in l0 else 0)
                if fh >= 7 or lh < 23: short[f"{day} dir{dr}"] = f"{f0}-{l0}"
        span[R1[rid]["route"]] = short
    res = {"what": __doc__.split("\n\n")[0], "jason": "Let's look at a car free Ghent , what do we need to change in the bus schedule?",
           "ghent": {"leagues": GHENT, "people_2020": people, "homes_2020": sum(b[4] for b in blocks), "blocks": len(blocks)},
           "routes_within_800_m": R1, "ghent_buses": [R1[r]["route"] for r in local], "edge": [R1[r]["route"] for r in edge],
           "span_short_of_6am_to_midnight": span,
           "workers": {"living_in_ghent_lodes_2024": workers, "not_placed": missing, "share_by_distance": by_band,
                       "by_city": {k: round(v / workers, 3) for k, v in county.most_common()}, "top_tracts": top},
           "routed": routed, "bikes_for_comparison": bikes, "cost": cost,
           "limits": ["LODES counts jobs, not trips, and leaves out uniformed military; a worker with two jobs counts twice.",
                      "Times are reach.py's: door to door at 7:30-8:10 for jobs, each need at its own hour, median of three departures.",
                      "A route's frequency rises only inside its own span today: no new early, late or Sunday runs.",
                      "Minutes between runs are an hour's runs at the Ghent stop each direction passes most, so 60 means one run that hour.",
                      "Ghent's residents are the 2020 census (6,523); the infill model's residents (pilots_norfolk.py) differ.",
                      "The cost prices whole routes, not only their Ghent stretch, at HRT's 2024 cost an hour."]}
    json.dump(res, open(os.path.join(OUT, "ghent_buses.json"), "w"), indent=1)
    print(json.dumps({k: res[k] for k in ("ghent", "ghent_buses", "edge", "span_short_of_6am_to_midnight")}, indent=1)[:4000])
    print(json.dumps({k: {kk: vv for kk, vv in v.items() if kk != "median_minutes_to"} for k, v in routed.items()}, indent=1))
    print(json.dumps(routed["today"]["median_minutes_to"])); print(json.dumps(bikes, indent=1))
    print(json.dumps({k: v for k, v in cost.items()}, indent=1))


if __name__ == "__main__":
    main()
