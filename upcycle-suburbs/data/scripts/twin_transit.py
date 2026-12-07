"""Transit in both frames, from each operator's own timetable (GTFS): every route's line, how often it runs in the
morning peak, and which stops are frequent.

The measure is the same on both sides: departures between 7:00 and 9:00 on an ordinary weekday, counted at each stop
for each route and direction. A route-direction's frequency is the median of those counts over its stops in the frame;
a route's is the higher of its two directions. A stop is frequent if any one route leaves it at least 8 times in those
two hours, each way being counted apart (every 15 minutes or better). Routes that only add up to every 15 minutes
together on a shared street don't count: that is stricter than a corridor map, and the same rule on both sides.

Weekdays: a Wednesday inside each feed's calendar (2026-11-18 where the feed covers it; 2026-06-10 for feeds whose
calendar ends before November).

Writes data/raw/twin/transit_<frame>.json (gitignored): routes (mode, name, colour, frequency, line in km) and stops
(position in km, frequent or not, mode).

    python3 data/scripts/twin_transit.py
"""
import csv
import io
import json
import os
import zipfile
from collections import Counter, defaultdict
from datetime import date

import numpy as np
from shapely.geometry import LineString, box

import twin

HERE = os.path.dirname(__file__)
RAW = os.path.join(HERE, "../raw")
TW = os.path.join(RAW, "twin")
FEEDS = {
    "hr": [("HRT", os.path.join(RAW, "gtfs", "feed"), date(2026, 11, 18))],
    "bcn": [("TMB", "tmb.zip", date(2026, 11, 18)), ("FGC", "fgc.zip", date(2026, 11, 18)),
            ("Rodalies", "rodalies.zip", date(2026, 6, 10)), ("TRAM", "tram.zip", date(2026, 6, 10)),
            ("Trambesòs", "trambesos.zip", date(2026, 6, 10)), ("Bus 892", "bus892.zip", date(2026, 11, 18))],
}
AM0, AM1 = 7 * 3600, 9 * 3600
FREQUENT = 8                                        # departures in two hours, one route, one direction


def mode(rt):
    rt = int(rt)
    if rt in (0, 5) or 900 <= rt < 1000:
        return "tram"
    if rt in (1, 7, 12) or 400 <= rt < 500:       # 7: funicular (Montjuïc's runs on the metro fare)
        return "metro"
    if rt == 2 or 100 <= rt < 200:
        return "rail"
    if rt == 4 or 1000 <= rt < 1300:
        return "ferry"
    return "bus"


class Feed:
    def __init__(self, src):
        self.src = src
        self.z = zipfile.ZipFile(os.path.join(TW, "gtfs", src)) if src.endswith(".zip") else None

    def has(self, name):
        return (name in self.z.namelist()) if self.z else os.path.exists(os.path.join(self.src, name))

    def rows(self, name):
        if not self.has(name):
            return
        fh = io.TextIOWrapper(self.z.open(name), encoding="utf-8-sig") if self.z else \
            open(os.path.join(self.src, name), encoding="utf-8-sig")
        for r in csv.DictReader(fh):
            yield {(k or "").strip(): (v or "").strip() for k, v in r.items()}


def secs(t):
    h, m, s = t.split(":")
    return int(h) * 3600 + int(m) * 60 + int(s)


def services(F, day):
    ymd, wd = day.strftime("%Y%m%d"), day.strftime("%A").lower()
    on = set()
    for r in F.rows("calendar.txt") or []:
        if r["start_date"] <= ymd <= r["end_date"] and r.get(wd) == "1":
            on.add(r["service_id"])
    for r in F.rows("calendar_dates.txt") or []:
        if r["date"] == ymd:
            (on.add if r["exception_type"] == "1" else on.discard)(r["service_id"])
    return on


def load(key, label, src, day):
    f = twin.FRAMES[key]
    F = Feed(src)
    on = services(F, day)
    routes = {r["route_id"]: r for r in F.rows("routes.txt")}
    trips = {r["trip_id"]: r for r in F.rows("trips.txt") if r["service_id"] in on}
    stops = {}
    for r in F.rows("stops.txt"):
        if r.get("stop_lat") and r.get("stop_lon"):
            stops[r["stop_id"]] = twin.to_km(f, float(r["stop_lon"]), float(r["stop_lat"]))
    inside = {s for s, (x, y) in stops.items() if abs(x) <= twin.W_KM / 2 + 1 and abs(y) <= twin.H_KM / 2 + 1}
    freq = defaultdict(list)                        # trip -> [(start, end, headway)]
    for r in F.rows("frequencies.txt") or []:
        if r["trip_id"] in trips:
            freq[r["trip_id"]].append((secs(r["start_time"]), secs(r["end_time"]), int(r["headway_secs"])))
    seq = defaultdict(list)                         # trip -> [(sequence, stop, departure)]
    for r in F.rows("stop_times.txt"):
        t = r["trip_id"]
        if t in trips:
            tm = r["departure_time"] or r["arrival_time"]
            seq[t].append((int(r["stop_sequence"]), r["stop_id"], secs(tm) if tm else None))
    for t, s in seq.items():                        # stops between timepoints: interpolate by position in the trip
        s.sort()
        known = [i for i, x in enumerate(s) if x[2] is not None]
        if len(known) < len(s) and len(known) >= 2:
            v = np.interp(range(len(s)), known, [s[i][2] for i in known])
            seq[t] = [(a, b, int(v[i])) for i, (a, b, _) in enumerate(s)]
        else:
            seq[t] = [x for x in s if x[2] is not None]
    count = Counter()                               # (route, direction, stop) -> departures 7-9
    shape_use = defaultdict(Counter)                # (route, direction) -> shape or stop pattern -> AM trips
    for t, s in seq.items():
        if not s:
            continue
        T = trips[t]
        rd = (T["route_id"], T.get("direction_id") or "0")
        t0 = s[0][2]
        starts = [t0] if t not in freq else [x for a, b, h in freq[t] for x in range(a, b, h)]
        am_trips = 0
        for st in starts:
            hit = False
            for _, stop, dep in s:
                d = dep - t0 + st
                if AM0 <= d < AM1 and stop in inside:
                    count[(*rd, stop)] += 1
                    hit = True
            am_trips += hit
        pattern = T.get("shape_id") or "|".join(x[1] for x in s)
        shape_use[rd][pattern] += am_trips + 0.001 * len(starts)       # all-day trips break ties
    shapes = defaultdict(list)
    if F.has("shapes.txt"):
        for r in F.rows("shapes.txt"):
            shapes[r["shape_id"]].append((int(float(r["shape_pt_sequence"])), float(r["shape_pt_lon"]),
                                          float(r["shape_pt_lat"])))
    frame = box(-twin.W_KM / 2, -twin.H_KM / 2, twin.W_KM / 2, twin.H_KM / 2)
    per_rd = defaultdict(list)
    for (r, d, stop), n in count.items():
        per_rd[(r, d)].append(n)
    out_routes, stop_best = [], defaultdict(int)
    def md(R):                                      # the tram feeds type some routes as rail
        return "tram" if label in ("TRAM", "Trambesòs") else mode(R["route_type"])

    for (r, d, stop), n in count.items():
        k = (stop, md(routes[r]))
        stop_best[k] = max(stop_best[k], n)
    by_route = defaultdict(dict)
    for (r, d), ns in per_rd.items():
        by_route[r][d] = float(np.median(ns))
    for r, R in routes.items():
        dirs = [rd for rd in shape_use if rd[0] == r]
        if not dirs:
            continue
        am = max(by_route.get(r, {}).values(), default=0)
        lines = []
        for rd in dirs:
            pat = shape_use[rd].most_common(1)[0][0]
            if pat in shapes:
                pts = [twin.to_km(f, lo, la) for _, lo, la in sorted(shapes[pat])]
            else:
                pts = [stops[x] for x in pat.split("|") if x in stops]
            if len(pts) < 2:
                continue
            g = LineString(pts).simplify(0.02).intersection(frame)
            for part in getattr(g, "geoms", [g]):
                if part.geom_type == "LineString" and part.length > 0.05:
                    lines.append([[round(x, 3), round(y, 3)] for x, y in part.coords])
        if not lines:
            continue
        out_routes.append(dict(feed=label, id=r, mode=md(R),
                               name=R.get("route_short_name") or R.get("route_long_name"),
                               long=R.get("route_long_name", ""), color=R.get("route_color", ""),
                               am=am, lines=lines))
    out_stops = []
    for (stop, m), n in stop_best.items():
        x, y = stops[stop]
        if abs(x) <= twin.W_KM / 2 and abs(y) <= twin.H_KM / 2:
            out_stops.append(dict(x=round(x, 3), y=round(y, 3), mode=m, am=n, feed=label))
    print(f"{label}: {len(on)} services on {day}, {len(trips)} trips, {len(out_routes)} routes in frame,",
          f"{len(out_stops)} stops with AM service, {sum(s['am'] >= FREQUENT for s in out_stops)} frequent")
    return out_routes, out_stops


def main():
    for key, feeds in FEEDS.items():
        R, S = [], []
        for label, src, day in feeds:
            r, s = load(key, label, src, day)
            R += r
            S += s
        with open(os.path.join(TW, f"transit_{key}.json"), "w") as fh:
            json.dump(dict(routes=R, stops=S, frequent=FREQUENT, am=[AM0, AM1]), fh)


if __name__ == "__main__":
    main()
