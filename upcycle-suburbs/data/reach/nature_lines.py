"""Saturday lines to the big wild places, on top of the Aim for 100 network (reach/hundred.py).
Usage (from data/): python3 -I reach/nature_lines.py     -> output/reach_u/gtfs_nature/, sat_nature.cfg.json, nature_lines.json
Rule: every wild place of 2,500 acres or more (raw/reach/nature/hr.json) whose nearest edge is within 12 km, as the crow
flies, of a rapid stop gets a line from that stop to that edge. Nothing else is chosen by hand. A line runs express, the
straight line times 1.3 at the rapid lines' 40 km/h plus 30 s at each end, every 15 minutes from 8:00 to 19:00.
Cost as the network's (README, Aim for 100): timetable hours x 1.288 for layovers x $125.58 an hour (HRT, NTD 2024), on
52 Saturdays and 58 Sundays and holidays. The line ends at the edge of the place, not at a gate or a trailhead.
LAYOUT=five does the same on the five-floor layout's network (every file carries "_five")."""
import json, math, os, csv
R = "output/reach_u"; ACRES = 247.105
SUF = "_five" if os.environ.get("LAYOUT") == "five" else ""
MIN_ACRES, MAX_KM, DETOUR, KMH, DWELL, HEAD, FIRST, LAST = 2500, 12.0, 1.3, 40.0, 30, 900, 8 * 3600, 19 * 3600
LAYOVER, COST_H, DAYS = 1.288, 125.58, 52 + 58
def dist(a, b): return math.hypot((a[0] - b[0]) * 111195, (a[1] - b[1]) * 111195 * math.cos(math.radians((a[0] + b[0]) / 2)))
def hms(t): return f"{t // 3600:02d}:{t % 3600 // 60:02d}:{t % 60:02d}"
NAT = json.load(open("raw/reach/nature/hr.json"))
RS = sorted(set((a, b) for ln in json.load(open(f"{R}/hundred_lines{SUF}.json"))["rapid"] for a, b in ln))
lines = []
for p in NAT["wild"]:
    if p["km2"] * ACRES < MIN_ACRES: continue
    d, s, q = min(((dist(s, q), s, q) for q in p["pts"] for s in RS), key=lambda t: t[0])
    if d / 1000 <= MAX_KM:
        km = d / 1000 * DETOUR; run = round(km / KMH * 3600 + DWELL)
        lines.append(dict(name=p["name"], acres=round(p["km2"] * ACRES), crow_km=round(d / 1000, 1), km=round(km, 1), run_min=round(run / 60, 1),
                          city_stop=list(s), edge=list(q), run_s=run))
G = f"{R}/gtfs_nature{SUF}"; os.makedirs(G, exist_ok=True)
W = lambda f, head: (lambda fh: (fh, csv.writer(fh)))(open(f"{G}/{f}", "w", newline=""))
stops, routes, trips, st = [], [], [], []
tt_hours = 0
for i, ln in enumerate(lines):
    a, b = f"N{i}_city", f"N{i}_edge"
    stops += [(a, a, *ln["city_stop"]), (b, b, *ln["edge"])]; routes.append((f"nature{i}", ln["name"], 3, ln["km"], 2))
    for d_, (x, y) in enumerate(((a, b), (b, a))):
        for t0 in range(FIRST, LAST + 1, HEAD):
            tid = f"nature{i}_{d_}_{t0}"; trips.append((f"nature{i}", "ALL", tid, d_))
            st += [(tid, hms(t0), hms(t0), x, 1), (tid, hms(t0 + ln["run_s"]), hms(t0 + ln["run_s"]), y, 2)]
            tt_hours += ln["run_s"] / 3600
    ln["trips_a_day"] = 2 * len(range(FIRST, LAST + 1, HEAD))
for f, head, rows in (("stops.txt", "stop_id,stop_name,stop_lat,stop_lon", stops), ("routes.txt", "route_id,route_short_name,route_type,km,stops", routes),
                      ("trips.txt", "route_id,service_id,trip_id,direction_id", trips), ("stop_times.txt", "trip_id,arrival_time,departure_time,stop_id,stop_sequence", st),
                      ("calendar.txt", "service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date", [("ALL", 0, 0, 0, 0, 0, 1, 1, 20260101, 20271231)])):
    with open(f"{G}/{f}", "w", newline="") as fh:
        w = csv.writer(fh); w.writerow(head.split(",")); w.writerows(rows)
cfg = json.load(open(f"{R}/sat_hundred{SUF}.cfg.json")); cfg["name"] = "Hampton Roads, aim for 100 with Saturday lines to the wild places"
cfg["feeds"]["nature"] = G; json.dump(cfg, open(f"{R}/sat_nature{SUF}.cfg.json", "w"), indent=1)
rev = tt_hours * LAYOVER * DAYS
out = dict(rule=dict(min_acres=MIN_ACRES, max_km=MAX_KM, detour=DETOUR, kmh=KMH, headway_s=HEAD, span=[hms(FIRST), hms(LAST)], days_a_year=DAYS),
           lines=[{k: v for k, v in ln.items() if k != "run_s"} for ln in lines], timetable_hours_a_day=round(tt_hours, 1),
           revenue_hours_a_year=round(rev), cost_a_year=round(rev * COST_H), acres_served=sum(ln["acres"] for ln in lines))
json.dump(out, open(f"output/nature_lines{SUF}.json", "w"), indent=1)
for ln in out["lines"]: print(ln)
print({k: v for k, v in out.items() if k not in ("lines", "rule")})
