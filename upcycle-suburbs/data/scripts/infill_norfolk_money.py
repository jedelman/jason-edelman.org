"""Norfolk alone: the money for small-lot infill.

Jason, 12-12, on asking for Norfolk alone: "Because if we can pull this off with Norfolk only we're in the money".

infill_norfolk.py shows the room. This adds up what the same path costs and brings, from numbers the project already
holds. Nothing here is a forecast; each line says what it assumes.

  the ground    the assessed land value under the lots the homes stand on (infill_norfolk.py carries the roll's land
                value for each parcel, by share of its ground)
  the building  the model's home ($240,000, builders_ledger.py) and Alicia Pederson's range for a small building
  the parks     pocket parks at the Phoenix price the README uses ($565,000 an acre, land excluded), and pulling up
                asphalt at the state highway bid averages ($0.75 to $1.48 a square foot)
  the buses     every route every 15 minutes (reach.py's FREQ=900 rule, repeated here) on the part of today's HRT
                timetable that runs in Norfolk: a trip's time between two stops counts as Norfolk's when both stops are
                in Norfolk, half when one is. Timetable hours to revenue hours x 1.288 and $125.58 an hour, as
                reach/network_cost.py. A year is 255 weekdays, 52 Saturdays, 58 Sundays and holidays.
  the cars      Norfolk's cars by tenure (unsprawl_flows.py, from the ACS), each at what a car costs a household of its
                tenure (car_cost.py: CEX 2025 by tenure, $7,446 a renter's car and $6,143 an owner's), and again with
                every car at AAA's new car ($10,992) as the high case. Per household unless a key says otherwise
                (Jason, 12-18: "by default let's try to calculate per-household unless otherwise specified")
  the city      real estate tax at $1.23 per $100 (Norfolk's FY2026 rate) on the building, a home and an acre
  a household   what a new home would have to rent for to earn what Norfolk's rentals earn today (the money model's
                gross yield: rent over assessed value, ACS and the roll), beside today's average rent and a car
  in common     the same home paid off with 30-year bonds at the money model's real rates (30-year inflation-protected
                Treasuries, Aaa corporate bonds), in level payments, and what it costs once they are repaid. Running
                costs are the money model's assumption (40% of gross rent), taken two ways: as that share of the new
                home's market rent, and as the dollars an existing rental's running costs come to
  the pace      homes a year to finish inside the 27.5-year term the money model uses (Jason, 12-09), beside what
                Norfolk and the seven cities permit

    python3 scripts/infill_norfolk_money.py      # from data/, after infill_norfolk.py score and unsprawl_flows.py

Writes output/infill_norfolk_money.json.
"""
import bisect, collections, csv, datetime, json, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import twin, unsprawl as U
import car_cost as CC

DATA = os.path.join(HERE, "..")
OUT, RAW = os.path.join(DATA, "output"), os.path.join(DATA, "raw")
ACRE = 4046.8564224
TAX = 1.23 / 100                       # Norfolk real estate tax, FY2026
PARK_ACRE = 565_000.0                  # build a neighbourhood park, Phoenix 2024 fee study, land excluded
DEPAVE_SQFT = (0.75, 1.48)             # pull up asphalt, state highway bid averages
HER_HOME = (253_400.0, 380_100.0)      # Pederson's $4-6M building of 20,000 sq ft as the model's homes (courtyard_lots.py)
LAYOVER, COST_H = 1.288, 125.58        # HRT, NTD 2024, as reach/network_cost.py
DAYS = {"weekday": 255, "saturday": 52, "sunday": 58}
FREQ = 900


def secs(t):
    h, m, s = t.strip().split(":")
    return int(h) * 3600 + int(m) * 60 + int(s)


def buses(H, nf):
    """Timetable hours a day, all of HRT and the part in Norfolk, today and with every pattern every 15 minutes."""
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
    st = collections.defaultdict(list)
    for r in rd("stop_times.txt"):
        st[r["trip_id"]].append((int(r["stop_sequence"]), r["stop_id"], secs(r["arrival_time"]), secs(r["departure_time"])))
    cal, cd, trips = rd("calendar.txt"), rd("calendar_dates.txt"), rd("trips.txt")
    out = {}
    for day, ds in cfg["dates"].items():
        D = datetime.date.fromisoformat(ds); ymd = D.strftime("%Y%m%d"); wd = D.strftime("%A").lower()
        act = {r["service_id"] for r in cal if r[wd] == "1" and r["start_date"] <= ymd <= r["end_date"]}
        for r in cd:
            if r["date"] == ymd:
                (act.add if r["exception_type"] == "1" else act.discard)(r["service_id"])
        pat = collections.defaultdict(list)                      # stop pattern -> [(arrivals, departures)]
        for t in trips:
            if t["service_id"] in act and t["trip_id"] in st:
                rows = sorted(st[t["trip_id"]])
                pat[tuple(x[1] for x in rows)].append(([x[2] for x in rows], [x[3] for x in rows]))
        tot = collections.Counter()
        for key, ts in pat.items():
            ts.sort(key=lambda t: t[1][0])
            n_now = len(ts)
            n_15 = n_now
            if len(key) > 1:                                      # reach.py's rule: a run every FREQ seconds across the pattern's own span
                have = [t[1][0] for t in ts]
                for t0 in range(ts[0][1][0], ts[-1][1][0] + 1, FREQ):
                    j = bisect.bisect_left(have, t0 - FREQ // 2)
                    if j < len(have) and abs(have[j] - t0) < FREQ // 2:
                        continue
                    n_15 += 1
            mid = sorted(ts, key=lambda t: t[0][-1] - t[1][0])[len(ts) // 2]       # the run reach.py copies
            def split(run):
                a, d = run
                whole = a[-1] - d[0]
                inside = 0.0
                for i in range(len(key) - 1):
                    seg = a[i + 1] - d[i] + (d[i + 1] - a[i + 1] if i + 1 < len(key) - 1 else 0)
                    inside += seg * (in_nf.get(key[i], False) + in_nf.get(key[i + 1], False)) / 2
                return whole, inside
            for run in ts:
                w, i = split(run)
                tot["now"] += w; tot["now_nf"] += i; tot["f15"] += w; tot["f15_nf"] += i
            w, i = split(mid)
            tot["f15"] += w * (n_15 - n_now); tot["f15_nf"] += i * (n_15 - n_now)
        out[day] = {k: v / 3600 for k, v in tot.items()}
    year = {k: sum(out[d][k] * DAYS[d] for d in DAYS) for k in ("now", "now_nf", "f15", "f15_nf")}
    money = lambda h: h * LAYOVER * COST_H
    return {"timetable_hours_a_day": out, "timetable_hours_a_year": year,
            "norfolks_share_of_todays_timetable": year["now_nf"] / year["now"],
            "a_year": {"all_of_hrt_today": money(year["now"]), "norfolks_part_today": money(year["now_nf"]),
                       "all_of_hrt_every_15_minutes": money(year["f15"]), "norfolks_part_every_15_minutes": money(year["f15_nf"]),
                       "added_in_norfolk": money(year["f15_nf"] - year["now_nf"])},
            "note": "Timetable hours x 1.288 for layovers x $125.58 an hour (HRT, NTD 2024 bus). Every mode in HRT's feed is priced as a bus. "
                    "A trip's time counts as Norfolk's by where its stops are, so a route that crosses the city line is split."}


def main():
    I = json.load(open(os.path.join(OUT, "infill_norfolk.json")))
    F = json.load(open(os.path.join(OUT, "flows_five.json")))
    B = json.load(open(os.path.join(OUT, "builders_ledger.json")))
    H, _ = U.load_all()
    nf = U.city_grid(H) == U.CITY_ORDER.index("Norfolk")
    bus = buses(H, nf)

    home = B["a_home_in_the_plan"]["building_cost"]
    hh = F["households"]["by_city"]["Norfolk"]
    cars_hh = (hh["cars_owner"] + hh["cars_renter"]) / hh["households"]
    permits = B["the_work"]["today_a_year"]["by_city"]
    seven = sum(v["homes"] for v in permits.values())
    lots = I["inventory"]["lots"]
    people = I["norfolk"]["people"]
    gross, rent_now, term = F["yields"]["gross"], F["yields"]["norfolk_rent_per_renter"], F["assume"]["term_years"]["value"]
    run_share, bond_years = F["assume"]["running_cost_share"]["value"], F["assume"]["fund_bond_years"]["value"]
    priced = F["climate_fund_region"]["rate"]["bonds"]["priced_against"]
    rates = {"the public's rate": priced["the public's rate (30-year inflation-protected Treasuries)"]["real_rate"],
             "Aaa corporate bonds": priced["Aaa corporate bonds"]["real_rate"]}
    level = lambda r, n: r / (1 - (1 + r) ** -n)                  # a level payment a year, per dollar borrowed
    cars_renter = hh["cars_renter"] / hh["renters"]
    own_cars = hh["cars_owner"] / hh["owners"]
    # a car a year by its household's tenure, in each case; the blend is for cars nobody can say whose they are
    R = {case: {"renting": CC.rate("renting", case), "owning": CC.rate("owning", case),
                "blend": CC.blended(hh["cars_renter"], hh["cars_owner"], case)} for case in CC.CASES}
    central = CC.CASES[0]
    car = R[central]["blend"]

    def in_common(cost, case=central):
        cr = R[case]
        now = rent_now + cars_renter * cr["renting"]               # what the average renting household pays for its home and its cars
        own_now = hh["owner_costs"] / hh["owners"] + own_cars * cr["owning"]
        out = {"what_a_renting_household_pays_today_for_rent_and_its_cars": now, "cars_a_renting_household": cars_renter,
               "what_an_owning_household_pays_today_for_its_home_and_its_cars": own_now, "cars_an_owning_household": own_cars,
               "owner_costs_a_year": hh["owner_costs"] / hh["owners"],
               "at_the_yield_norfolks_rentals_earn_against_an_owner_today_with_no_car": cost * gross - own_now,
               "bond_years": bond_years, "running_cost_share_of_gross_rent": run_share,
               "at_the_yield_norfolks_rentals_earn": {"a_year": cost * gross, "against_today_with_no_car": cost * gross - now}}
        for label, running in (("running_costs_as_the_new_homes_share", run_share * cost * gross),
                               ("running_costs_as_an_existing_rentals_dollars", run_share * rent_now)):
            rows = {"running_costs_a_year": running}
            for name, r in rates.items():
                pay = level(r, bond_years) * cost
                rows[name] = {"real_rate": r, "bond_payment_a_year": pay, "a_year_while_the_bonds_run": pay + running,
                              "against_today_with_no_car": pay + running - now, "against_todays_rent_alone": pay + running - rent_now,
                              "cars_that_close_the_gap_on_rent_alone": max(0.0, (pay + running - rent_now) / cr["renting"]),
                              "a_year_once_they_are_repaid": running, "against_today_with_no_car_once_repaid": running - now}
            out[label] = rows
        return out
    def new_home(cost, case=central):
        r = R[case]                                                # a renting household moves into the new home
        return {"building_and_ground": cost, "rent_a_year_at_the_yield_norfolks_rentals_earn": cost * gross, "that_yield": gross,
                "average_rent_a_renter_pays_today": rent_now, "more_a_year": cost * gross - rent_now,
                "more_a_year_less_one_car": cost * gross - rent_now - r["renting"],
                "more_a_year_less_every_car_the_average_household_owns": cost * gross - rent_now - cars_hh * r["blend"],
                "more_a_year_less_every_car_the_average_renting_household_owns": cost * gross - rent_now - cars_renter * r["renting"],
                "cars_that_close_the_gap": (cost * gross - rent_now) / r["renting"], "a_renters_car_a_year": r["renting"]}

    res = {"what": "Norfolk alone, small-lot infill: what it costs and what it brings. Not a forecast. Per household unless a key says otherwise.",
           "norfolk": {"households": hh["households"], "cars": hh["cars_owner"] + hh["cars_renter"], "cars_a_household": cars_hh,
                       "cars_a_renting_household": cars_renter, "cars_an_owning_household": own_cars,
                       "car_spending_a_year": CC.spending(hh["cars_renter"], hh["cars_owner"]),
                       "car_spending_a_household_a_year": {"all": CC.spending(hh["cars_renter"], hh["cars_owner"]) / hh["households"],
                                                           "renting": cars_renter * R[central]["renting"],
                                                           "owning": own_cars * R[central]["owning"]},
                       "a_car_a_year": {"renting": R[central]["renting"], "owning": R[central]["owning"], "norfolk_blend": car},
                       "at_a_new_cars_cost": {"car_spending_a_year": CC.spending(hh["cars_renter"], hh["cars_owner"], "a new car"),
                                              "car_spending_a_household_a_year": {"all": cars_hh * CC.NEW_CAR, "renting": cars_renter * CC.NEW_CAR,
                                                                                  "owning": own_cars * CC.NEW_CAR},
                                              "a_car_a_year": CC.NEW_CAR},
                       "car_costs": CC.describe(),
                       "homes_permitted_a_year": permits["Norfolk"]["homes"], "homes_the_seven_cities_permit_a_year": seven,
                       "years_of_the_seven_cities_permits_the_lots_hold": lots["room_for_homes"] / seven},
           "the_lots": {"assessed_land": lots["assessed_land"], "an_acre": lots["assessed_land_an_acre"],
                        "a_home_of_room": lots["assessed_land_a_home_of_room"], "on_taxable_parcels": lots["assessed_land_on_taxable_parcels"],
                        "tax_on_that_land_a_year": lots["assessed_land_on_taxable_parcels"] * TAX},
           "a_home": {"building": home, "her_building_a_home": HER_HOME, "tax_a_year_on_the_building": home * TAX,
                      "land_under_it_in_the_regional_plan_after_the_move": B["a_home_in_the_plan"]["land_under_it_after_the_move"]},
           "an_acre_of_lot": {"homes": lots["room_for_homes"] / lots["acres"], "building": home * lots["room_for_homes"] / lots["acres"],
                              "tax_a_year_on_the_building": home * lots["room_for_homes"] / lots["acres"] * TAX,
                              "assessed_land_today": lots["assessed_land_an_acre"],
                              "tax_a_year_today_if_taxable": lots["assessed_land_an_acre"] * TAX},
           "buses": bus}
    for key, name in (("todays_buses", "todays_buses"), ("every_15_minutes", "every_15_minutes")):
        r = I[key]; last = r["plus_public_things"]; g = last["the_ground_the_homes_stand_on"]; nm = r["nobody_moves_shops_and_parks_come_to_them"]
        homes = last["moved"]["homes"]
        pub = ("the city, its schools and housing authority",)
        inst = ("the state, universities, hospitals and nonprofits", "religious")
        park = lambda n, a: {"parks": n, "acres": a, "to_build": a * PARK_ACRE,
                             "to_pull_up_the_asphalt": [a * 43560 * x for x in DEPAVE_SQFT]}
        newly = last["pass"] - r["today"]["pass"]
        res[name] = {
            "homes": homes, "years_at_norfolks_pace": last["moved"]["years_at_norfolks_permit_pace"],
            "the_building": {"at_the_models_home": homes * home, "at_her_buildings_range": [homes * x for x in HER_HOME],
                             "a_year_at_norfolks_pace": permits["Norfolk"]["homes"] * home},
            "the_ground": {"acres": g["acres"], "assessed_land": g["assessed_land"], "an_acre": g["assessed_land_an_acre"],
                           "a_home": g["assessed_land_a_home"], "share_of_a_homes_cost": g["assessed_land_a_home"] / (g["assessed_land_a_home"] + home),
                           "already_the_citys_schools_or_housing_authoritys": {"acres": sum(g["by_who_holds_it"][k]["acres"] for k in pub),
                                                                               "assessed_land": sum(g["by_who_holds_it"][k]["assessed_land"] for k in pub)},
                           "state_universities_hospitals_nonprofits_and_religious": {"acres": sum(g["by_who_holds_it"][k]["acres"] for k in inst),
                                                                                     "assessed_land": sum(g["by_who_holds_it"][k]["assessed_land"] for k in inst)},
                           "on_taxable_parcels": g["on_taxable_parcels"], "tax_on_it_today_a_year": g["on_taxable_parcels"] * TAX,
                           "by_who_holds_it": g["by_who_holds_it"]},
            "pocket_parks": park(last["pocket_parks"], last["pocket_park_acres"]),
            "pocket_parks_if_nobody_moves": park(nm["pocket_parks"], nm["pocket_park_acres"]),
            "the_citys_tax_on_the_buildings_a_year_gross": homes * home * TAX,
            "people_who_newly_pass": newly * people, "households_who_newly_pass": newly * people / people * hh["households"],
            "car_money_a_year_if_each_gave_up_one_car": newly * hh["households"] * car,
            "car_money_a_year_if_each_gave_up_every_car": newly * hh["households"] * cars_hh * car,
            "the_pace": {"homes_a_year_to_finish_in_the_term": homes / term, "term_years": term,
                         "against_what_norfolk_permits": homes / term / permits["Norfolk"]["homes"],
                         "against_what_the_seven_cities_permit": homes / term / seven},
            "a_household_in_a_new_home": new_home(home + g["assessed_land_a_home"]),
            "the_same_home_held_in_common": in_common(home + g["assessed_land_a_home"]),
            "at_a_new_cars_cost": {"a_household_in_a_new_home": new_home(home + g["assessed_land_a_home"], "a new car"),
                                   "the_same_home_held_in_common": in_common(home + g["assessed_land_a_home"], "a new car")},
        }
    res["frequent_buses_against_homes"] = {
        "added_in_norfolk_a_year": bus["a_year"]["added_in_norfolk"],
        "a_norfolk_household_a_year": bus["a_year"]["added_in_norfolk"] / hh["households"],
        "share_of_a_car": bus["a_year"]["added_in_norfolk"] / hh["households"] / car,
        "share_of_a_households_car_spending": bus["a_year"]["added_in_norfolk"] / CC.spending(hh["cars_renter"], hh["cars_owner"]),
        "people_spared_a_move": I["todays_buses"]["plus_public_things"]["moved"]["people"] - I["every_15_minutes"]["plus_public_things"]["moved"]["people"],
        "homes_not_needed": res["todays_buses"]["homes"] - res["every_15_minutes"]["homes"],
        "building_not_needed": (res["todays_buses"]["homes"] - res["every_15_minutes"]["homes"]) * home}
    floors = I["rules"]["floors"]
    res["note"] = ("Gross and partial. With the same people in Norfolk, every home filled on a lot is a home emptied elsewhere in the city, so the tax on the "
                   "new buildings is a gain only where the home left behind keeps its value. Assessed land is the roll's value for the parcel, by share "
                   "of its ground; it is not what the ground would sell for once " + {4: "four", 5: "five"}.get(floors, str(floors)) + " floors are allowed on it. No rent, price, vacancy, finance cost "
                   "or sale is modelled. Car money is an if, not an estimate of what households would do.")
    json.dump(res, open(os.path.join(OUT, "infill_norfolk_money.json"), "w"), indent=1)
    b = res["buses"]
    print("buses, timetable hours a day:", {d: {k: round(v) for k, v in x.items()} for d, x in b["timetable_hours_a_day"].items()})
    print("   a year $M:", {k: round(v / 1e6, 1) for k, v in b["a_year"].items()}, "| Norfolk's share today", round(b["norfolks_share_of_todays_timetable"], 3))
    print("norfolk:", {k: round(v, 2) for k, v in res["norfolk"].items() if not isinstance(v, dict)}, "| a household on cars", {k: round(v) for k, v in res["norfolk"]["car_spending_a_household_a_year"].items()})
    print("the lots:", {k: round(v) for k, v in res["the_lots"].items()})
    print("an acre:", {k: round(v) for k, v in res["an_acre_of_lot"].items()})
    for name in ("todays_buses", "every_15_minutes"):
        r = res[name]
        print(name, "homes", round(r["homes"]), "| building $B", round(r["the_building"]["at_the_models_home"] / 1e9, 2),
              [round(x / 1e9, 1) for x in r["the_building"]["at_her_buildings_range"]], "| a year at pace $M", round(r["the_building"]["a_year_at_norfolks_pace"] / 1e6))
        g = r["the_ground"]
        print("   ground: acres", round(g["acres"]), "$M", round(g["assessed_land"] / 1e6), "a home $", round(g["a_home"]), "share of cost", round(g["share_of_a_homes_cost"], 3),
              "| city's", {k: round(v, 1) for k, v in g["already_the_citys_schools_or_housing_authoritys"].items()},
              "| inst", {k: round(v, 1) for k, v in g["state_universities_hospitals_nonprofits_and_religious"].items()}, "| tax today $M", round(g["tax_on_it_today_a_year"] / 1e6, 2))
        print("   parks:", r["pocket_parks"], "| nobody moves:", r["pocket_parks_if_nobody_moves"])
        print("   pace:", {k: round(v, 3) for k, v in r["the_pace"].items()})
        print("   a household:", {k: round(v, 3) for k, v in r["a_household_in_a_new_home"].items()})
        for lab in ("running_costs_as_the_new_homes_share", "running_costs_as_an_existing_rentals_dollars"):
            c = r["the_same_home_held_in_common"][lab]
            print("   in common,", lab, "| running", round(c["running_costs_a_year"]))
            for name in rates:
                print("      ", name, {k: round(v, 3) for k, v in c[name].items()})
        c = r["the_same_home_held_in_common"]
        print("   today: rent + cars", round(c["what_a_renting_household_pays_today_for_rent_and_its_cars"]), "cars a renting household", round(c["cars_a_renting_household"], 2),
              "| at market", {k: round(v) for k, v in c["at_the_yield_norfolks_rentals_earn"].items()},
              "| owner today", round(c["what_an_owning_household_pays_today_for_its_home_and_its_cars"]), "cars", round(c["cars_an_owning_household"], 2),
              "new home at market against an owner", round(c["at_the_yield_norfolks_rentals_earn_against_an_owner_today_with_no_car"]))
        print("   tax on buildings gross $M", round(r["the_citys_tax_on_the_buildings_a_year_gross"] / 1e6, 1), "| households newly passing", round(r["households_who_newly_pass"]),
              "| car money $M one car", round(r["car_money_a_year_if_each_gave_up_one_car"] / 1e6), "every car", round(r["car_money_a_year_if_each_gave_up_every_car"] / 1e6))
    print("frequent buses:", {k: round(v, 3) for k, v in res["frequent_buses_against_homes"].items()})


if __name__ == "__main__":
    main()
