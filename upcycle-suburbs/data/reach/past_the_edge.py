"""Who has a bus today past the edge of the study, and would have none on the redrawn map.

The model's ground is 44 by 36 km around Norfolk (front/region.json, "frame"). Today's buses run past it, mostly into
upper Newport News, and the redrawn map doesn't. This counts the people there by 2020 census block group, each measured
from the middle of where its people live, and prices keeping today's routes as they run now.

    python3 reach/past_the_edge.py          # from data/, after the redrawn feed exists (REDRAW.md, "Run it")

Reads raw/gtfs/feed, raw/redraw/back_365.5_1 and raw/redraw/harbor, raw/cenpop, raw/acs. Writes output/past_the_edge.json.
People living on bases aren't taken out here, as they are inside the frame.
"""
import collections, csv, datetime, importlib.util, json, sys

sys.path[:0] = ["reach", "scripts"]
import redraw as R
from scipy.spatial import cKDTree

spec = importlib.util.spec_from_file_location("front_page", "scripts/front_page.py"); page = importlib.util.module_from_spec(spec); spec.loader.exec_module(page)
CITY = {"700": "Newport News", "650": "Hampton", "800": "Suffolk", "740": "Portsmouth", "710": "Norfolk", "550": "Chesapeake", "810": "Virginia Beach"}
WALK = 600                                                                  # seconds: ten minutes, straight line plus 30%
HOUR, LAYOVER = 125.58, 1.288                                               # NTD 2024; hours paid for each hour between stops
W, S, E, N = json.load(open("../front/region.json"))["frame"]


def inside(lon, lat):
    x, y = page.xy(lon, lat)
    return W <= x <= E and S <= y <= N


def rows(path):
    return csv.DictReader(open(path, encoding="utf-8-sig"))


def near(points):
    return cKDTree([R.ST.xy(lat, lon) for lon, lat in points])


def service_days(calendar):
    """Days a week each service runs, from one Wednesday, one Saturday and one Sunday in December 2026."""
    names = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"); change = collections.defaultdict(set); days = collections.Counter()
    for c in rows("raw/gtfs/feed/calendar_dates.txt"): change[c["service_id"], c["date"]].add(c["exception_type"])
    for day, n in (("20261209", 5), ("20261212", 1), ("20261213", 1)):
        name = names[datetime.datetime.strptime(day, "%Y%m%d").weekday()]
        for c in calendar:
            x = change[c["service_id"], day]; runs = c[name] == "1" and c["start_date"] <= day <= c["end_date"]
            if "1" in x or runs and "2" not in x: days[c["service_id"]] += n
    return days


def census(table, columns):
    return {r["GEO_ID"][9:]: [float(r[c] or 0) for c in columns] for r in csv.DictReader(open(f"raw/acs/acsdt5y2023-{table}.dat"), delimiter="|") if r["GEO_ID"].startswith("1500000US51")}


def main():
    feed = "raw/gtfs/feed/"; stop = {r["stop_id"]: (float(r["stop_lon"]), float(r["stop_lat"])) for r in rows(feed + "stops.txt")}
    calendar = list(rows(feed + "calendar.txt")); days = service_days(calendar); trip = {r["trip_id"]: r["service_id"] for r in rows(feed + "trips.txt")}
    weekday = {c["service_id"] for c in calendar if c["wednesday"] == "1" and c["start_date"] <= "20261209" <= c["end_date"]}
    used, when = set(), collections.defaultdict(list)
    for r in rows(feed + "stop_times.txt"):
        if trip[r["trip_id"]] in weekday: used.add(r["stop_id"])
        if r["departure_time"]:
            h, m, s = map(int, r["departure_time"].split(":")); when[r["trip_id"]].append((h + m / 60 + s / 3600, r["stop_id"]))
    hours = sum((max(v)[0] - min(v)[0]) * days[trip[t]] * 365 / 7 for t, v in when.items() if any(not inside(*stop[s]) for _, s in v))
    today = near([stop[s] for s in used]); new = near([(float(r["stop_lon"]), float(r["stop_lat"])) for d in ("back_365.5_1", "harbor") for r in rows(f"raw/redraw/{d}/stops.txt")])
    cars, ride = census("b25044", ["B25044_E001", "B25044_E003", "B25044_E010"]), census("b08301", ["B08301_E001", "B08301_E010"])
    people, by_city, homes, no_car, bus = 0, collections.Counter(), 0, 0, 0
    for r in rows("raw/cenpop/CenPop2020_Mean_BG51.txt"):
        lon, lat = float(r["LONGITUDE"]), float(r["LATITUDE"])
        if r["COUNTYFP"] not in CITY or inside(lon, lat): continue
        here = R.ST.xy(lat, lon); foot = lambda tree: R.foot(tree.query(here)[0])
        if foot(today) <= WALK < foot(new):
            g = "51" + r["COUNTYFP"] + r["TRACTCE"] + r["BLKGRPCE"]; p = int(r["POPULATION"]); c = cars.get(g, [0, 0, 0]); b = ride.get(g, [0, 0])
            people += p; by_city[CITY[r["COUNTYFP"]]] += p; homes += c[0]; no_car += c[1] + c[2]; bus += b[1]
    out = dict(people_who_lose_every_stop=people, by_city={k: v for k, v in by_city.most_common() if v}, households=round(homes), households_without_a_car=round(no_car), bus_to_work=round(bus),
               keep_todays_trips_there_usd_m=round(hours * LAYOVER * HOUR / 1e6, 1))
    json.dump(out, open("output/past_the_edge.json", "w"), indent=1); print(json.dumps(out, indent=1))


main()
