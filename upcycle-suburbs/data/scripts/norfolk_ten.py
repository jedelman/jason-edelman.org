"""Norfolk alone, the sketch: every bus route at least every 10 minutes, and infill on parking and vacant lots.

Jason, 12-12: "Let's sketch that scenario. Just Norfolk. Cost, routes, who pays, outcomes , timeline."

The scenario is the model's own: infill_norfolk.py's last step at buses every 10 minutes (reach.py FREQ=600: every
stop pattern runs at least every 10 minutes across its own span of the day), written by
    SWEEP=f10 SWEEP_OUT=infill_norfolk_ten.json SWEEP_STATE=infill_norfolk_state_f10.npz python3 scripts/infill_norfolk.py score
This script adds:
  routes   HRT's timetable route by route: weekday trips, the busiest pattern's midday gap, and revenue hours a year in
           Norfolk, today and at every 10 minutes (the money script's split of each run by its stops in Norfolk);
           buses in service at the weekday peak on routes that touch Norfolk (runs under way, times LAYOVER).
  cars     Norfolk's car study's density slope (-0.122 cars a household a log unit of homes per acre, block groups)
           applied to the 400 m blocks before and after the moves, and its transit slope (infill_norfolk_stay.json).
           Densities are capped at the study's 90th percentile (8.0 homes an acre) for the cautious figure.
  the rest read from the model's outputs (money, carbon, the renter's ledger) and the FY2027 adopted budget.

From data/:
    python3 scripts/norfolk_ten.py        # -> output/norfolk_ten.json
"""
import bisect
import collections
import csv
import datetime
import json
import math
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.dirname(HERE)
OUT, RAW = os.path.join(DATA, "output"), os.path.join(DATA, "raw")
sys.path.insert(0, HERE)
import twin                                                    # noqa: E402
import unsprawl as U                                           # noqa: E402
from infill_norfolk_money import DAYS, LAYOVER, COST_H, secs   # noqa: E402

FREQ = 600
AGG = 4
ACRES_A_BLOCK = (0.1 * AGG) ** 2 * 247.105                     # a 400 m block, gross
HOME_PEOPLE = 2.5
DENS_SLOPE, DENS_CI = -0.1223, (-0.1985, -0.0461)              # norfolk_cars.json, levers.density.cars_per_hh_per_log
DENS_CAP = 7.993                                                # the car study's 90th percentile of homes an acre
HOME_BUILDING = 240_000.0
TAX_ON_BUILDING = 2952.0                                        # a home's building at Norfolk's FY2026 rate (money json)


def routes(H, nf):
    f, (ny, nx) = H["f"], nf.shape
    cfg = json.load(open(os.path.join(OUT, "reach_u", "today.cfg.json")))
    feed = os.path.join(DATA, cfg["feeds"]["hrt"])
    rd = lambda n: list(csv.DictReader(open(os.path.join(feed, n), encoding="utf-8-sig")))
    S = rd("stops.txt")
    xk, yk = twin.to_km(f, np.array([float(r["stop_lon"]) for r in S]), np.array([float(r["stop_lat"]) for r in S]))
    cx, cy = twin.cell_of(xk, yk)
    ok = (cx >= 0) & (cx < nx) & (cy >= 0) & (cy < ny)
    inside = np.zeros(len(S), bool)
    inside[ok] = nf[cy[ok], cx[ok]]
    in_nf = {r["stop_id"]: bool(v) for r, v in zip(S, inside)}
    names = {r["route_id"]: (r["route_short_name"], r["route_long_name"]) for r in rd("routes.txt")}
    st = collections.defaultdict(list)
    for r in rd("stop_times.txt"):
        st[r["trip_id"]].append((int(r["stop_sequence"]), r["stop_id"], secs(r["arrival_time"]), secs(r["departure_time"])))
    cal, cd, trips = rd("calendar.txt"), rd("calendar_dates.txt"), rd("trips.txt")
    R = collections.defaultdict(lambda: collections.Counter())
    gaps = collections.defaultdict(list)
    spans = {"now": [], "f10": []}                               # weekday runs on routes touching Norfolk: (start, end)
    for day, ds in cfg["dates"].items():
        D = datetime.date.fromisoformat(ds); ymd = D.strftime("%Y%m%d"); wd = D.strftime("%A").lower()
        act = {r["service_id"] for r in cal if r[wd] == "1" and r["start_date"] <= ymd <= r["end_date"]}
        for r in cd:
            if r["date"] == ymd:
                (act.add if r["exception_type"] == "1" else act.discard)(r["service_id"])
        pat = collections.defaultdict(list)
        for t in trips:
            if t["service_id"] in act and t["trip_id"] in st:
                rows = sorted(st[t["trip_id"]])
                pat[(t["route_id"], tuple(x[1] for x in rows))].append(([x[2] for x in rows], [x[3] for x in rows]))
        for (rid, key), ts in pat.items():
            ts.sort(key=lambda t: t[1][0])
            touches = any(in_nf.get(s, False) for s in key)
            added = []
            if len(key) > 1:
                have = [t[1][0] for t in ts]
                for t0 in range(ts[0][1][0], ts[-1][1][0] + 1, FREQ):
                    j = bisect.bisect_left(have, t0 - FREQ // 2)
                    if j < len(have) and abs(have[j] - t0) < FREQ // 2:
                        continue
                    added.append(t0)
            mid = sorted(ts, key=lambda t: t[0][-1] - t[1][0])[len(ts) // 2]

            def split(run):
                a, d = run
                inside_s = 0.0
                for i in range(len(key) - 1):
                    seg = a[i + 1] - d[i] + (d[i + 1] - a[i + 1] if i + 1 < len(key) - 1 else 0)
                    inside_s += seg * (in_nf.get(key[i], False) + in_nf.get(key[i + 1], False)) / 2
                return a[-1] - d[0], inside_s
            w_mid, i_mid = split(mid)
            for run in ts:
                w, i = split(run)
                R[rid][f"{day}_trips_now"] += 1
                R[rid]["h_now"] += w * DAYS[day] / 3600; R[rid]["h_now_nf"] += i * DAYS[day] / 3600
            R[rid][f"{day}_trips_f10"] += len(ts) + len(added)
            R[rid]["h_f10"] += (sum(split(r)[0] for r in ts) + w_mid * len(added)) * DAYS[day] / 3600
            R[rid]["h_f10_nf"] += (sum(split(r)[1] for r in ts) + i_mid * len(added)) * DAYS[day] / 3600
            if day == "weekday":
                dep = [t[1][0] for t in ts if 10 * 3600 <= t[1][0] <= 15 * 3600]
                if len(dep) > 1:
                    gaps[rid].append((len(ts), float(np.median(np.diff(dep))) / 60))
                if touches:
                    for run in ts:
                        spans["now"].append((run[1][0], run[0][-1])); spans["f10"].append((run[1][0], run[0][-1]))
                    dur = mid[0][-1] - mid[1][0]
                    spans["f10"] += [(t0, t0 + dur) for t0 in added]
                R[rid]["touches_norfolk"] = max(R[rid]["touches_norfolk"], int(touches))

    def peak(sp):
        ev = sorted([(a, 1) for a, b in sp] + [(b, -1) for a, b in sp])
        n = m = 0; at = 0
        for t, d in ev:
            n += d
            if n > m: m, at = n, t
        return m, at
    fleet = {k: {"runs_under_way_at_peak": peak(v)[0], "peak_at": str(datetime.timedelta(seconds=peak(v)[1])),
                 "buses_in_service": peak(v)[0] * LAYOVER} for k, v in spans.items()}
    rows = []
    for rid, c in R.items():
        if not c["touches_norfolk"]:
            continue
        g = max(gaps[rid])[1] if gaps[rid] else None
        rows.append({"route": names.get(rid, (rid, ""))[0], "name": names.get(rid, ("", rid))[1],
                     "weekday_trips_now": c["weekday_trips_now"], "weekday_trips_f10": c["weekday_trips_f10"],
                     "midday_gap_now_min": g, "hours_a_year_now": c["h_now"], "hours_a_year_f10": c["h_f10"],
                     "hours_in_norfolk_now": c["h_now_nf"], "hours_in_norfolk_f10": c["h_f10_nf"],
                     "added_cost_in_norfolk": (c["h_f10_nf"] - c["h_now_nf"]) * LAYOVER * COST_H})
    rows.sort(key=lambda r: -r["added_cost_in_norfolk"])
    return rows, fleet


def cars_by_density(st):
    res, leave, new = st["residents"], st["f10_leave"], st["f10_new"]
    ny, nx = res.shape
    blk = lambda a: a[: ny // AGG * AGG, : nx // AGG * AGG].reshape(ny // AGG, AGG, nx // AGG, AGG).sum((1, 3))
    before, after = blk(res), blk(res - leave + new)
    hh0, hh1 = before / HOME_PEOPLE, np.maximum(after, 0) / HOME_PEOPLE

    def term(hh, cap):
        d = hh / ACRES_A_BLOCK
        d = np.minimum(d, DENS_CAP) if cap else d
        return float((hh * np.log(np.where(hh > 0, d, 1))).sum())
    out = {}
    for cap in (True, False):
        dl = term(hh1, cap) - term(hh0, cap)
        out["capped" if cap else "uncapped"] = {"fewer_cars": -DENS_SLOPE * dl, "interval": [-DENS_CI[1] * dl, -DENS_CI[0] * dl]}
    movers = float(leave.sum())
    d_from = float((blk(leave) * np.log(np.maximum(hh0, 1e-9) / ACRES_A_BLOCK)).sum() / max(blk(leave).sum(), 1e-9))
    d_to = float((blk(new) * np.log(np.maximum(hh1, 1e-9) / ACRES_A_BLOCK)).sum() / max(blk(new).sum(), 1e-9))
    out["movers"] = movers
    out["movers_homes_an_acre"] = {"from": math.exp(d_from), "to": math.exp(d_to)}
    out["households"] = float(hh0.sum())
    return out


# Who pays today, from HRT's FY2027 Final Operating Budget & TSPs (Audit & Budget Review Committee package, 05/26/2026,
# https://gohrt.com/wp-content/uploads/2026/04/ABRC-Meeting-Package-05.26.26.pdf), slide 20, "FY2027 FINAL TSP - NORFOLK",
# read off the slide image: Norfolk's bus, its light rail and its ferry. Slide 12 gives cost per service hour by mode.
HRT_NORFOLK = {"bus": {"hours": 241800, "expense": 30192427, "farebox": 2312441, "federal_and_state": 15927806, "local": 11952180},
               "light_rail": {"hours": 27573, "expense": 14958174, "farebox": 833942, "federal_and_state": 5879167, "local": 8245065},
               "ferry": {"hours": 3146, "expense": 1294622, "farebox": 152018, "federal_and_state": 783585, "local": 359019},
               "local_contribution": 24900842}
HRT_COST_AN_HOUR = {"bus": 124.87, "rail": 542.49, "ferry": 411.51}      # FY27, slide 12
HRT_ALL_BUS_HOURS = {"local_bus_total": 679187, "regional": 121426}       # slides 15 and 12
HRRTF_FY2027 = {"revenue": 36.6e6, "rts_operations_and_maintenance": 25.63e6}   # HRTAC HRRTF FY26-31 plan, approved 6/12/2025
OPERATORS = {"needed": 471, "short": 40}          # WHRO, 2026-06-17: "short roughly 40 operators out of the 471 needed"
BEB_PRICE = {"sfmta_2025_bus_only": 7178705 / 5, "hrt_cip_planning": 53e6 / 33}   # SFMTA board 12/16/2025; HRT CIP FY26-35
MODE = {"800": "rail", "090": "ferry"}


def main():
    H, _ = U.load_all()
    nf = U.city_grid(H) == U.CITY_ORDER.index("Norfolk")
    rows, fleet = routes(H, nf)
    st = np.load(os.path.join(OUT, "infill_norfolk_state_f10.npz"))
    dens = cars_by_density(st)
    ten = json.load(open(os.path.join(OUT, "infill_norfolk_ten.json")))["f10"]
    stay = json.load(open(os.path.join(OUT, "infill_norfolk_stay.json")))
    carbon = json.load(open(os.path.join(OUT, "infill_norfolk_carbon.json")))
    money = json.load(open(os.path.join(OUT, "infill_norfolk_money.json")))
    last = ten["plus_public_things_parks_until_none_are_short"]
    homes = last["moved"]["homes"]
    permits = money["norfolk"]["homes_permitted_a_year"]
    car = money["norfolk"]["a_car_a_year"]["norfolk_blend"]        # a Norfolk car a year by tenure (car_cost.py)
    new_car = money["norfolk"]["at_a_new_cars_cost"]["a_car_a_year"]
    h_now = sum(r["hours_in_norfolk_now"] for r in rows)
    h_f10 = sum(r["hours_in_norfolk_f10"] for r in rows)
    transit = stay["cars"]["fewer_cars"]
    share_f10 = h_f10 / sum(r["hours_a_year_f10"] for r in rows)
    for r in rows:                                        # the model's hours: timetable hours with layover
        r["revenue_hours_in_norfolk_now"] = r["hours_in_norfolk_now"] * LAYOVER
        r["revenue_hours_in_norfolk_f10"] = r["hours_in_norfolk_f10"] * LAYOVER
    # The carbon ledger a year: added buses (battery, today's grid) against the cars shed and the homes moved into
    # apartments; the building is the one-time debt it repays.
    cr = carbon["rules"]; tc = carbon["the_cars"]
    t_car = [t / tc["cars"] for t in tc["t_co2_a_year"]]           # Norfolk's own two estimates, a car a year
    bus_added = (h_f10 - h_now) * LAYOVER * cr["electric_t_co2_a_revenue_hour_todays_grid"]
    cars_gone = transit["central"] + dens["capped"]["fewer_cars"]
    car_t = [cars_gone * t for t in t_car]
    home_t = carbon["frequencies"]["every 10 minutes"]["homes_t_co2_saved_a_year"]["todays_grid"]
    net = [ct + home_t - bus_added for ct in car_t]
    bld = carbon["frequencies"]["every 10 minutes"]["building_t_co2_once"]
    ledger = {"buses_added_t_a_year": bus_added, "t_a_car_a_year": t_car, "cars_gone_central": cars_gone,
              "cars_t_saved_a_year": car_t, "homes_t_saved_a_year": home_t, "net_t_saved_a_year": net,
              "building_t_once": bld,
              "years_to_repay_the_building": {"fastest": bld["first_quartile"] / net[1], "median_low": bld["median"] / net[0],
                                              "median_high": bld["median"] / net[1], "slowest": bld["third_quartile"] / net[0]}}
    out = {
        "what": "Norfolk alone: every route at least every 10 minutes, and courtyard buildings on parking and vacant lots",
        "routes": rows,
        "service": {"timetable_hours_in_norfolk_now": h_now, "timetable_hours_in_norfolk_f10": h_f10,
                    "revenue_hours_in_norfolk_now": h_now * LAYOVER, "revenue_hours_in_norfolk_f10": h_f10 * LAYOVER,
                    "cost_now": h_now * LAYOVER * COST_H, "cost_f10": h_f10 * LAYOVER * COST_H,
                    "added": (h_f10 - h_now) * LAYOVER * COST_H, "cost_a_revenue_hour": COST_H, "layover": LAYOVER,
                    "routes_touching_norfolk": len(rows), "norfolks_share_of_their_hours_f10": share_f10},
        "fleet_weekday_peak_routes_touching_norfolk": fleet,
        "the_ground": {"pass": last["pass"], "pass_off_the_base": last["pass_off_the_base"], "people_moving": last["moved"]["people"],
                       "homes": homes, "acres_of_lots": last["moved"]["acres_of_lots"], "pocket_parks": last["pocket_parks"],
                       "pocket_park_acres": last["pocket_park_acres"], "opened": last["opened"],
                       "the_ground_the_homes_stand_on": last["the_ground_the_homes_stand_on"],
                       "building": homes * HOME_BUILDING, "tax_on_the_new_buildings_a_year": homes * TAX_ON_BUILDING},
        "cars": {"by_transit_reach": transit, "by_density": dens,
                 "together_central": transit["central"] + dens["capped"]["fewer_cars"]},
        "carbon_every_10_minutes": {k: v for k, v in carbon["frequencies"]["every 10 minutes"].items()
                                    if k in ("bus_t_co2_a_year", "building_t_co2_once", "homes_t_co2_saved_a_year")},
        "carbon_ledger_a_year": ledger,
        "car_money_kept_a_year": cars_gone * car,             # a Norfolk car by tenure (car_cost.py via the money model)
        "car_money_kept_a_year_at_a_new_cars_cost": cars_gone * new_car,
        "who_pays": who_pays(rows, fleet),
        "people_within_a_15_minute_walk": within_a_walk(st, nf),
        "the_move": the_move(homes, {"density": dens["capped"]["fewer_cars"],
                                     "gap": {"at_the_model_bus_rate": (h_f10 - h_now) * LAYOVER * COST_H / car - (transit["central"] + dens["capped"]["fewer_cars"]),
                                             "at_the_model_bus_rate_at_a_new_cars_cost": (h_f10 - h_now) * LAYOVER * COST_H / new_car - (transit["central"] + dens["capped"]["fewer_cars"])}}),
        "timeline": {"homes": homes, "norfolk_permits_a_year": permits, "years_at_norfolks_pace": homes / permits,
                     "seven_cities_permit_a_year": money["norfolk"]["homes_the_seven_cities_permit_a_year"],
                     "service_hours_multiple": h_f10 / h_now},
    }
    json.dump(out, open(os.path.join(OUT, "norfolk_ten.json"), "w"), indent=1)
    print(json.dumps({k: out[k] for k in ("service", "fleet_weekday_peak_routes_touching_norfolk", "cars", "timeline")}, indent=1))
    print("routes:")
    for r in rows:
        print(f"  {r['route']:>4} {r['name'][:34]:34} trips {r['weekday_trips_now']:>4} -> {r['weekday_trips_f10']:>4}  "
              f"midday gap {('-' if r['midday_gap_now_min'] is None else round(r['midday_gap_now_min'])):>4} min  "
              f"Norfolk h {r['hours_in_norfolk_now']:>8,.0f} -> {r['hours_in_norfolk_f10']:>8,.0f}  +${r['added_cost_in_norfolk'] / 1e6:5.1f}M")


def within_a_walk(st, nf):
    """People within a 15-minute walk (the 928 m disc, as infill_norfolk_layout.py) of the movers' old homes and
    their new ones, of those who stay, and of all Norfolk: the count a friend's house is drawn from."""
    from unsprawl_spectra import unpack, walkshed, wpct
    res = st["residents"].astype(float); base = st["on_base"].astype(float)
    U = json.load(open(os.path.join(DATA, "..", "unsprawl-hr", "unsprawl.json")))
    region = unpack(U["today"]["pop"], np.uint16, nf.shape).astype(float) / U["pop_scale"]
    outside = np.where(nf, 0.0, region)
    leave, new = st["f10_leave"].astype(float), st["f10_new"].astype(float)
    after = res - leave + new; stay = res - leave
    W0 = walkshed(outside + res + base); W1 = walkshed(outside + after + base)
    m0, m1, ms = leave > 1e-6, new > 1e-6, nf & (stay > 0.5)
    ma0, ma1 = nf & (res > 0.5), nf & (after > 0.5)
    return {"movers_old_homes": wpct(W0[m0], leave[m0]), "movers_new_homes": wpct(W1[m1], new[m1]),
            "stayers_today": wpct(W0[ms], stay[ms]), "stayers_after": wpct(W1[ms], stay[ms]),
            "norfolk_today": wpct(W0[ma0], res[ma0]), "norfolk_after": wpct(W1[ma1], after[ma1])}


# What the move itself can do (12-13 reading, at source): the car study's carless share and the evidence on moves.
CARLESS_NOW = 0.109                 # Norfolk block groups, output/norfolk_cars.json
KLEIN_SMART = (0.20, 0.32)          # JTLU 2019, PSID: a move to the 99th percentile of transit access, per two-year wave
OWN_NO_PARKING = {"san_francisco_lottery": 0.38, "portland_new_multifamily": 0.72}   # Millard-Ball et al. 2022; Portland 2012


def the_move(homes, cars_now_gap):
    """Households in the new buildings that might give up a car, by three lines of evidence, against the gap."""
    own = homes * (1 - CARLESS_NOW)
    return {"households_moving": homes, "car_owning_households_moving": own,
            "todays_behaviour_density_slope_cars": cars_now_gap["density"],
            "move_to_top_transit_tier_households_shedding_a_car_extra": own * (KLEIN_SMART[1] - KLEIN_SMART[0]),
            "no_on_site_parking_households_giving_up_cars": {k: homes * ((1 - CARLESS_NOW) - v) for k, v in OWN_NO_PARKING.items()},
            "the_gap_cars": cars_now_gap["gap"]}


def who_pays(rows, fleet):
    """Today's split for Norfolk, the added cost with the Tide and the ferry at their own hourly cost, the cross-city
    share the regional fund could carry, the fleet's capital and the operators."""
    def added(r, rate):
        return (r["hours_in_norfolk_f10"] - r["hours_in_norfolk_now"]) * LAYOVER * rate
    by_mode = {}
    for r in rows:
        m = MODE.get(r["route"], "bus")
        by_mode[m] = by_mode.get(m, 0.0) + added(r, HRT_COST_AN_HOUR[m] if m != "bus" else COST_H)
    cross = [r for r in rows if r["hours_a_year_f10"] and r["hours_in_norfolk_f10"] / r["hours_a_year_f10"] < 0.95]
    cross_added = sum(added(r, HRT_COST_AN_HOUR[MODE[r["route"]]] if r["route"] in MODE else COST_H) for r in cross)
    tot = sum(by_mode.values())
    nb = HRT_NORFOLK["bus"]
    extra_buses = fleet["f10"]["buses_in_service"] - fleet["now"]["buses_in_service"]
    added_rev_h = sum((r["hours_in_norfolk_f10"] - r["hours_in_norfolk_now"]) * LAYOVER for r in rows)
    all_bus_h = sum(HRT_ALL_BUS_HOURS.values())
    return {
        "hrt_fy2027_norfolk": HRT_NORFOLK,
        "todays_bus_shares": {k: nb[k] / nb["expense"] for k in ("farebox", "federal_and_state", "local")},
        "added_cost_by_mode": by_mode, "added_cost_modes_at_their_own_rate": tot,
        "fares_at_todays_bus_recovery": tot * nb["farebox"] / nb["expense"],
        "state_formula_cap_30pct_of_added": 0.30 * tot,
        "cross_city_routes": [r["route"] for r in cross], "cross_city_added_in_norfolk": cross_added,
        "regional_fund_fy2027": HRRTF_FY2027,
        "fleet_capital_extra_buses_in_service": extra_buses,
        "fleet_capital": {k: extra_buses * v for k, v in BEB_PRICE.items()},
        "fleet_capital_federal_share_80pct": {k: 0.8 * extra_buses * v for k, v in BEB_PRICE.items()},
        "operators": {**OPERATORS, "added_revenue_hours_in_norfolk": added_rev_h, "hrt_fy27_bus_hours_all": all_bus_h,
                      "added_as_share_of_all_hrt_bus_hours": added_rev_h / all_bus_h,
                      "operators_if_they_scale_with_hours": OPERATORS["needed"] * added_rev_h / all_bus_h},
    }


if __name__ == "__main__":
    main()
