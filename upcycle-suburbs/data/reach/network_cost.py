"""What the Aim for 100 network costs to run, from its own timetable, for the four-floor layout and the five-floor one.

The README's method (Aim for 100, "What it costs"): timetable hours a day (each trip's last arrival less its first
departure; the new network runs the same every day) x 365 x 1.288 for layovers (HRT's 2024 NTD bus revenue hours,
769,031, over its own timetable year, 597,099) x $125.58 an hour (HRT, NTD 2024 bus). Today's HRT routes run every 15
minutes are the same in both layouts (5,820 weekday timetable hours; 1.95 million timetable hours a year) and are
added to give the whole network.

    python3 -I reach/network_cost.py        # from data/, after reach/hundred.py prep (and LAYOUT=five ... prep)
"""
import csv, json, os

HERE = os.path.dirname(os.path.abspath(__file__))
R = os.path.join(HERE, "..", "output", "reach_u")
LAYOVER, COST_H = 1.288, 125.58
HRT15_YEAR_H = 4.53e6 - 7066 * 365          # today's routes every 15 minutes: the README's 4.53 million less the new network
PEOPLE = 1138809


def secs(t):
    h, m, s = t.split(":")
    return int(h) * 3600 + int(m) * 60 + int(s)


def day_hours(feed):
    a, b = {}, {}
    for r in csv.DictReader(open(os.path.join(feed, "stop_times.txt"))):
        t = r["trip_id"]
        d, e = secs(r["departure_time"]), secs(r["arrival_time"])
        a[t] = min(a.get(t, d), d); b[t] = max(b.get(t, e), e)
    return sum(b[t] - a[t] for t in a) / 3600, len(a)


out = {}
for key, feed in (("four floors", "gtfs_hundred"), ("five floors, a fifth park", "gtfs_hundred_five")):
    p = os.path.join(R, feed)
    if not os.path.exists(p):
        continue
    h, n = day_hours(p)
    new = h * 365 * LAYOVER
    whole = new + HRT15_YEAR_H * LAYOVER
    out[key] = dict(trips_a_day=n, timetable_hours_a_day=round(h), new_network=dict(revenue_hours=round(new), dollars=round(new * COST_H),
                    a_resident=round(new * COST_H / PEOPLE)),
                    whole_network=dict(revenue_hours=round(whole), dollars=round(whole * COST_H), a_resident=round(whole * COST_H / PEOPLE)))
json.dump(out, open(os.path.join(HERE, "..", "output", "network_cost.json"), "w"), indent=1)
print(json.dumps(out, indent=1))
