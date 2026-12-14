"""The rapid lines of the Aim for 100 network (five-floor layout, rule 2b), read as light rail.

Jason, 12-11, on each city keeping its own people: "And it gives us a light rail network!" reach/hundred.py already
draws the rapid lines "as light rail or bus rapid transit" and prices them as buses. This reads the network it wrote
(output/reach_u/gtfs_hundred_five) and reports the rapid lines as rail would need them:

  - corridor km: each stretch between two rapid stops counted once, however many lines share it (a track is laid once),
    on the straight line x 1.15 (the feed's own detour), split into land and today's water crossings (the stretch
    between the two shore stops, whose length is the crossing's own);
  - by city: which city each stretch's two ends lie in (unsprawl.city_grid), so a stretch is one city's or crosses a line;
  - running cost: the rapid lines' timetable hours x 365 x 1.288 (network_cost.py's layover factor), at HRT's NTD 2024
    bus cost ($125.58 an hour, what network_cost.py charges) and at the Tide's ($492.71);
  - building cost: the land corridor at two local prices, neither adjusted for inflation: the Tide as built
    ($338.3 million for 7.4 miles, CTB presentation 13 July 2011) and the Virginia Beach extension as estimated at 15%
    design ($310 million for 3.4 miles, CTB/DRPT presentation 16 March 2016). Crossings are left as buses in today's
    tunnels and on today's bridges: a rail tube under the harbour isn't priced here.

Who pays (Jason, 12-11): "If Virginia Beach wants light rail they can very well pay for it. Everyone else can dip
into the regional fund". As a rule: a stretch of corridor is the fund's if any line that stays out of Virginia Beach
runs on it. A stretch only Virginia Beach's lines use is Virginia Beach's, wherever it lies, and stays a rapid bus
unless Virginia Beach builds it. Corridor km are split by the city each 100 m of a stretch lies in. The fund's
part is then set against the regional fund in output/flows_five.json: what it adds in present value, and the charge
if only households outside Virginia Beach on the trust's ground carry it, on the fund's own terms (the fund's ratio
of present value to a year's charge).

    python3 reach/rail_cost.py        # from data/, after LAYOUT=five reach/hundred.py prep: output/rail_five.json
"""
import csv, json, math, os, sys
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.normpath(os.path.join(HERE, ".."))
sys.path.insert(0, os.path.join(DATA, "scripts"))
FEED = os.path.join(DATA, "output", "reach_u", "gtfs_hundred_five")
LAYOVER, BUS_H, TIDE_H = 1.288, 125.58, 492.71
# NTD report year 2024 (data.transportation.gov ekg5-frzt), operating cost per vehicle revenue hour by mode, from
# scripts/ntd_compare.py's download: 23 light rail systems, 20 bus rapid transit systems. A light rail vehicle hour is
# one car for one hour; the timetable here counts a train as one car.
RAIL_H = {"san_diego_the_lowest": 212.29, "us_median_of_23_systems": 464.84, "the_tide": TIDE_H}
BRT_H_MEDIAN = 173.65
MILE = 1.609344
TIDE = (338.3e6, 7.4)             # dollars, miles: as built, 2011
VB = (310e6, 3.4)                 # dollars, miles: estimated at 15% design, 2016
PEOPLE = 1138809
OUT_OF_FUND = "Virginia Beach"    # pays for its own rail


def secs(t):
    h, m, s = t.split(":")
    return int(h) * 3600 + int(m) * 60 + int(s)


def main():
    import numpy as np
    import unsprawl as U
    import twin
    H, B = U.load_all()
    f = H["f"]
    city = U.city_grid(H)
    names = U.CITY_ORDER

    def city_at(lat, lon):
        x, y = twin.to_km(f, lon, lat)
        cx, cy = twin.cell_of(np.array([float(x)]), np.array([float(y)]))
        if not (0 <= cx[0] < twin.NX and 0 <= cy[0] < twin.NY):
            return "Elsewhere"
        return names[int(city[cy[0], cx[0]])]

    def km_by_city(a, b, km):
        """km of the stretch a-b in each city, sampled every 100 m along the straight line."""
        n = max(2, int(km / 0.1) + 1)
        out = defaultdict(float)
        for i in range(n):
            t = (i + 0.5) / n
            out[city_at(a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]))] += km / n
        return out

    def km_between(a, b):
        xa, ya = twin.to_km(f, a[1], a[0])
        xb, yb = twin.to_km(f, b[1], b[0])
        return math.hypot(float(xa) - float(xb), float(ya) - float(yb)) * 1.15

    stops = {r["stop_id"]: (float(r["stop_lat"]), float(r["stop_lon"])) for r in csv.DictReader(open(os.path.join(FEED, "stops.txt")))}
    routes = {r["route_id"]: r for r in csv.DictReader(open(os.path.join(FEED, "routes.txt")))}
    rapid = {k for k, r in routes.items() if r["route_type"] == "0"}
    trips = {r["trip_id"]: r["route_id"] for r in csv.DictReader(open(os.path.join(FEED, "trips.txt")))}
    seqs, first, last = defaultdict(list), {}, {}
    for r in csv.DictReader(open(os.path.join(FEED, "stop_times.txt"))):
        t = r["trip_id"]
        if trips[t] not in rapid:
            continue
        d, e = secs(r["departure_time"]), secs(r["arrival_time"])
        first[t] = min(first.get(t, d), d)
        last[t] = max(last.get(t, e), e)
        if t.endswith("_0_19800"):                      # one trip a line, the first outbound of the day (5:30)
            seqs[trips[t]].append((int(r["stop_sequence"]), r["stop_id"], e))
    hours_day = sum(last[t] - first[t] for t in first) / 3600

    def crossing(a, b):
        return a.startswith("X") and b.startswith("X") and a[:-2] == b[:-2]

    seg, lines, cross_h_share = {}, [], 0.0
    users = defaultdict(set)                            # stretch -> the lines that run on it
    line_h = {}                                         # line -> timetable hours a day
    wet_h = {}                                          # line -> of those, hours a day on a crossing
    ntrips = defaultdict(int)
    for t, rid in trips.items():
        if rid in rapid:
            ntrips[rid] += 1
    for rid, ss in seqs.items():
        ss.sort()
        ids = [s for _, s, _ in ss]
        km = wet = 0.0
        for (_, a, ta), (_, b, tb) in zip(ss, ss[1:]):
            d = km_between(stops[a], stops[b])
            if crossing(a, b):                          # the feed times a crossing by its own length, not the straight line
                d = (tb - ta - 30) / 3600 * 40.0
                cross_h_share += (tb - ta) * ntrips[rid]
                wet_h[rid] = wet_h.get(rid, 0.0) + (tb - ta) * ntrips[rid] / 3600
                wet += d
            km += d
            seg.setdefault(tuple(sorted((a, b))), (d, crossing(a, b), city_at(*stops[a]), city_at(*stops[b])))
            users[tuple(sorted((a, b)))].add(rid)
        lines.append(dict(route=rid, ends=[ids[0], ids[-1]], cities=[city_at(*stops[ids[0]]), city_at(*stops[ids[-1]])],
                          km=round(km, 1), on_crossings_km=round(wet, 1), stops=len(ids),
                          crossings=sorted({a[:-2] for a in ids if a.startswith("X")})))
    for t in first:
        line_h[trips[t]] = line_h.get(trips[t], 0.0) + (last[t] - first[t]) / 3600
    # who pays: a line is Virginia Beach's if any stop of it lies in Virginia Beach
    vb_lines = {rid for rid, ss in seqs.items() if any(city_at(*stops[sid]) == OUT_OF_FUND for _, sid, _ in ss)}
    split = dict(fund=defaultdict(float), own=defaultdict(float))
    for key, (d, x, _, _) in seg.items():
        if x:
            continue
        who = "own" if users[key] <= vb_lines else "fund"
        for c, v in km_by_city(stops[key[0]], stops[key[1]], d).items():
            split[who][c] += v
    exact = defaultdict(float)
    for who in split:
        for c, v in split[who].items():
            exact[c] += v
    fund_km, own_km = sum(split["fund"].values()), sum(split["own"].values())
    fund_h = sum(h - wet_h.get(rid, 0.0) for rid, h in line_h.items() if rid not in vb_lines)     # on land
    own_h = sum(h - wet_h.get(rid, 0.0) for rid, h in line_h.items() if rid in vb_lines)
    F = json.load(open(os.path.join(DATA, "output", "flows_five.json")))["climate_fund_region"]
    pv, charge, hh = F["uses"]["total"], F["charge_per_household_a_year"], F["households_on_trust_ground"]["after"]
    factor = pv / (hh * charge)                         # present value per dollar of yearly charge
    frame_hh = {c: v["frame_households"] for c, v in F["by_city"].items()}
    share_out = frame_hh[OUT_OF_FUND] / sum(frame_hh.values())
    hh_in, hh_out = hh * (1 - share_out), hh * share_out

    def bill(km, hours, households):
        b = {}
        for name, (dollars, miles) in (("at_the_tides_price", TIDE), ("at_the_vb_extensions_price", VB)):
            cost = km / MILE * dollars / miles
            b[name] = dict(build=round(cost), a_household_a_year_on_the_funds_terms=round(cost / factor / households))
        rev_h = hours * 365 * LAYOVER
        b["revenue_hours_a_year_on_land"] = round(rev_h)
        b["running_as_rail_adds_a_year"] = {k: round(rev_h * (v - BUS_H)) for k, v in RAIL_H.items()}
        b["running_adds_a_household_a_year"] = {k: round(rev_h * (v - BUS_H) / households) for k, v in RAIL_H.items()}
        b["running_as_bus_rapid_transit_adds_a_year"] = round(rev_h * (BRT_H_MEDIAN - BUS_H))
        return b
    who_pays = dict(
        rule="A stretch is the fund's if a line that stays out of Virginia Beach runs on it; otherwise it is Virginia Beach's.",
        lines=dict(fund=len(seqs) - len(vb_lines), virginia_beach=len(vb_lines)),
        fund=dict(land_corridor_km=round(fund_km, 1), miles=round(fund_km / MILE, 1),
                  by_city_km={k: round(v, 1) for k, v in sorted(split["fund"].items(), key=lambda kv: -kv[1])},
                  households_outside_virginia_beach_on_trust_ground=round(hh_in), **bill(fund_km, fund_h, hh_in)),
        virginia_beach=dict(land_corridor_km=round(own_km, 1), miles=round(own_km / MILE, 1),
                            by_city_km={k: round(v, 1) for k, v in sorted(split["own"].items(), key=lambda kv: -kv[1])},
                            households_in_virginia_beach_on_trust_ground=round(hh_out), **bill(own_km, own_h, hh_out)),
        regional_fund=dict(present_value=round(pv), charge_a_household_a_year=round(charge), pv_per_dollar_of_yearly_charge=round(factor, 2),
                           share_of_market_take=round(F["fund_share_of_market_take"], 3),
                           virginia_beach_share_of_households=round(share_out, 3),
                           virginia_beach_share_of_the_funds_uses=round((F["by_city"][OUT_OF_FUND]["new_city_land"] + F["by_city"][OUT_OF_FUND]["swaps"]) / pv, 3)))
    for name, (dollars, miles) in (("at_the_tides_price", TIDE), ("at_the_vb_extensions_price", VB)):
        cost = fund_km / MILE * dollars / miles
        who_pays["regional_fund"]["with_the_funds_rail_" + name] = dict(
            present_value=round(pv + cost), share_of_market_take=round((pv + cost) / F["market_land_take_with_car_saving"], 3))
        if F.get("rate"):     # the rate the fund carries: households repay the fund less the commercial ground rent
            rr, sh = F["rate"]["households_repay"], F["rate"]["share_of_market_take"]
            who_pays["regional_fund"]["with_the_funds_rail_" + name]["carried_share_of_market_take"] = round((rr + cost) / (rr / sh), 3)
    if F.get("rate"):
        who_pays["regional_fund"]["carried_rate"] = dict(
            average_charge_a_household_a_year=round(F["rate"]["average_charge_a_household_a_year"]),
            share_of_market_take=round(F["rate"]["share_of_market_take"], 3))
    land = sum(d for d, x, _, _ in seg.values() if not x)
    water = sum(d for d, x, _, _ in seg.values() if x)
    by_city = defaultdict(float)
    for d, x, ca, cb in seg.values():
        if not x:
            by_city[ca if ca == cb else "across a city line"] += d
    rev = hours_day * 365 * LAYOVER
    cross_share = cross_h_share / 3600 / hours_day if hours_day else 0.0
    out = dict(
        lines=sorted(lines, key=lambda l: -l["km"]),
        rapid_lines=len(lines), rapid_stops=len({s for l in seqs.values() for _, s, _ in l}),
        line_km=round(sum(l["km"] for l in lines), 1),
        corridor_km=dict(land=round(land, 1), crossings=round(water, 1), all=round(land + water, 1)),
        land_corridor_by_city_km={k: round(v, 1) for k, v in sorted(by_city.items(), key=lambda kv: -kv[1])},
        land_corridor_by_city_km_split_at_the_line={k: round(v, 1) for k, v in sorted(exact.items(), key=lambda kv: -kv[1])},
        who_pays=who_pays,
        lines_within_one_city=sum(1 for l in lines if l["cities"][0] == l["cities"][1] and not l["crossings"]),
        running=dict(timetable_hours_a_day=round(hours_day), revenue_hours_a_year=round(rev),
                     share_of_hours_on_crossings=round(cross_share, 3),
                     as_bus=round(rev * BUS_H), as_rail=round(rev * TIDE_H), rail_adds=round(rev * (TIDE_H - BUS_H)),
                     rail_on_land_bus_on_crossings_adds=round(rev * (1 - cross_share) * (TIDE_H - BUS_H)),
                     rail_adds_a_resident=round(rev * (1 - cross_share) * (TIDE_H - BUS_H) / PEOPLE),
                     cost_per_vehicle_hour=dict(bus_hrt=BUS_H, bus_rapid_transit_us_median=BRT_H_MEDIAN, light_rail=RAIL_H),
                     rail_on_land_adds_at={k: round(rev * (1 - cross_share) * (v - BUS_H)) for k, v in RAIL_H.items()}),
        building=dict(land_corridor_miles=round(land / MILE, 1),
                      per_mile=dict(tide_2011=round(TIDE[0] / TIDE[1]), vb_extension_2016=round(VB[0] / VB[1])),
                      at_the_tides_price=round(land / MILE * TIDE[0] / TIDE[1]),
                      at_the_vb_extensions_price=round(land / MILE * VB[0] / VB[1]),
                      note="Neither price is adjusted for inflation. Crossings stay buses and aren't priced."))
    json.dump(out, open(os.path.join(DATA, "output", "rail_five.json"), "w"), indent=1)
    print(json.dumps({k: v for k, v in out.items() if k != "lines"}, indent=1))
    for l in out["lines"]:
        print(f"  {l['route']:8} {l['ends'][0]:>26} -> {l['ends'][1]:<26} {l['km']:5.1f} km  {l['stops']:2} stops  {l['cities'][0]} -> {l['cities'][1]}  {'crossing ' + str(l['on_crossings_km']) + ' km' if l['crossings'] else ''}")


if __name__ == "__main__":
    main()
