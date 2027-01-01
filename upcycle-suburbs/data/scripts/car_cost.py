"""What cars cost: the rates every money script uses, worked per household.

Jason, 12-18, after a reader said the model's car cost looked low: "We should be clear when we're doing these
calculations about our units - by default let's try to calculate per-household unless otherwise specified."

So the money scripts work per household unless they say otherwise, and every figure names its unit: a household, a
car, a person, or the whole city. A household's spending on cars is its cars times what a car costs a household of its
tenure, because renters and owners spend differently on each car.

  central  BLS Consumer Expenditure Surveys 2025, Table 1710 (housing tenure), annual means: vehicle purchases (net
           outlay), gasoline and other fuels, and other vehicle expenses (finance charges, maintenance and repairs,
           insurance, rental, leases and licences). Spread over the vehicles the households have, so every age of car
           counts and a year's purchases are spread over the households that bought none.

               households   cars   a household a year   a month   a car a year
               all           1.9   $12,291              $1,024    $6,469
               owning        2.3   $14,130              $1,178    $6,143
               renting       1.2    $8,935                $745    $7,446

           Renters spend less a household but more a car: fewer cars carry the insurance and the loans.
  new car  AAA, Your Driving Costs 2026: a new car driven 10,000 miles a year costs $10,992, of which ownership is
           $8,506; at 15,000 miles, $12,863. The high case: every car costs what a new one does.
"""

SOURCE_CEX = ("BLS Consumer Expenditure Surveys 2025, Table 1710, housing tenure: "
              "https://www.bls.gov/cex/tables/calendar-year/mean-item-share-average-standard-error/cu-housing-tenure-2025.xlsx")
SOURCE_AAA = "AAA, Your Driving Costs 2026 (as cars/index.html cites it)"

CEX_2025 = {                       # annual means; cars are "Vehicles", the average number a household has
    "all": dict(cars=1.9, purchases=5023, fuel=2503, other=4765),
    "owning": dict(cars=2.3, purchases=5676, fuel=2847, other=5607),
    "renting": dict(cars=1.2, purchases=3831, fuel=1876, other=3228),
}
AAA_2026 = dict(new_car_10k_miles=10992, of_it_ownership=8506, new_car_15k_miles=12863)


def a_household(tenure):
    """What the average household of this tenure spends on its cars in a year (CEX)."""
    c = CEX_2025[tenure]
    return c["purchases"] + c["fuel"] + c["other"]


A_CAR = {t: a_household(t) / CEX_2025[t]["cars"] for t in CEX_2025}     # a car a year, by its household's tenure
NEW_CAR = AAA_2026["new_car_10k_miles"]                                  # a car a year, the high case
CASES = ("what households spend", "a new car")


def rate(tenure, case="what households spend"):
    """A car a year for a household of this tenure ('renting', 'owning' or 'all'), in the named case."""
    return NEW_CAR if case == "a new car" else A_CAR[tenure]


def spending(renters_cars, owners_cars, case="what households spend"):
    """A year on cars: renting households' cars and owning households' cars, each at its own tenure's rate.
    The unit is whatever the cars are: one household's cars, a neighbourhood's or the city's."""
    return renters_cars * rate("renting", case) + owners_cars * rate("owning", case)


def blended(renters_cars, owners_cars, case="what households spend"):
    """A car a year across a mix of renting and owning households' cars (for cars no one can say whose they are)."""
    return spending(renters_cars, owners_cars, case) / (renters_cars + owners_cars)


def describe():
    return {"unit": "dollars a year; a household's spending is its cars times its tenure's rate a car",
            "a_car_a_year": {"renting": A_CAR["renting"], "owning": A_CAR["owning"], "all": A_CAR["all"], "a_new_car": NEW_CAR},
            "a_household_a_year_nationally": {t: a_household(t) for t in CEX_2025},
            "sources": [SOURCE_CEX, SOURCE_AAA]}


# Chesapeake, Hampton, James City, Newport News, Norfolk, Poquoson, Portsmouth, Suffolk, Virginia Beach, Williamsburg, York
WHOLE_REGION = {"51550", "51650", "51095", "51700", "51710", "51735", "51740", "51800", "51810", "51830", "51199"}


def the_frame():
    """What a household in the Hampton Roads frame (twin.py's 44 by 36 km around Norfolk, the five pictures' region)
    spends on its cars: ACS 2019-2023 B25044 (tenure by vehicles available) for every census tract whose internal
    point is in the frame, five or more vehicles counted as five, priced at each tenure's rate a car. Writes
    output/car_cost_frame.json. With GROUND=whole (twin.py), the frame is the whole region, and only tracts in the study's
    eleven places count; that goes to output/car_cost_frame_whole.json."""
    import json, os, sys
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import twin
    f = twin.FRAMES["hr"]
    points = {}
    with open("raw/acs/2023_Gaz_tracts_national.txt", encoding="latin-1") as fh:
        head = [h.strip() for h in fh.readline().rstrip("\n").split("\t")]
        for line in fh:
            d = dict(zip(head, line.rstrip("\n").split("\t")))
            if d["USPS"] in ("VA", "NC"):
                points[d["GEOID"]] = (float(d["INTPTLONG"]), float(d["INTPTLAT"]))
    t = dict(tracts=0, households=0, owning=0, renting=0, owners_cars=0, renters_cars=0)
    with open("raw/acs/acsdt5y2023-b25044.dat") as fh:
        head = fh.readline().rstrip("\n").split("|")
        for line in fh:
            p = line.rstrip("\n").split("|")
            g = p[0][9:]
            if not p[0].startswith("1400000US") or g not in points:
                continue
            x, y = twin.to_km(f, *points[g])
            if abs(x) > twin.W_KM / 2 or abs(y) > twin.H_KM / 2 or (twin.WHOLE and g[:5] not in WHOLE_REGION):
                continue
            d = dict(zip(head, p))
            e = lambda k: float(d[f"B25044_E{k:03d}"] or 0)
            t["tracts"] += 1
            t["households"] += e(1); t["owning"] += e(2); t["renting"] += e(9)
            t["owners_cars"] += sum(k * e(3 + k) for k in range(1, 6))
            t["renters_cars"] += sum(k * e(10 + k) for k in range(1, 6))
    cars = t["owners_cars"] + t["renters_cars"]
    out = dict(t, cars=cars, cars_a_household=cars / t["households"],
               note="ACS 2019-2023 5-year B25044, tracts whose internal point is in the frame; five or more vehicles "
                    "counted as five, so cars are slightly undercounted")
    for case in CASES:
        sp = spending(t["renters_cars"], t["owners_cars"], case)
        out[case] = {"a_household_a_year": sp / t["households"], "a_car_a_year": sp / cars,
                     "a_renting_household_a_year": t["renters_cars"] * rate("renting", case) / t["renting"],
                     "an_owning_household_a_year": t["owners_cars"] * rate("owning", case) / t["owning"]}
    out["rates"] = describe()
    json.dump(out, open(f"output/car_cost_frame{twin.TAG}.json", "w"), indent=1)
    return out


if __name__ == "__main__":
    for t in CEX_2025:
        print(f"{t:8s} {CEX_2025[t]['cars']} cars  ${a_household(t):,} a household  ${a_household(t) / 12:,.0f} a month  ${A_CAR[t]:,.0f} a car")
    print(f"a new car (AAA, 10,000 mi): ${NEW_CAR:,} a car")
    import sys
    if sys.argv[1:] == ["frame"]:
        o = the_frame()
        c = o[CASES[0]]
        print(f"the frame: {o['tracts']} tracts, {o['households']:,.0f} households, {o['cars_a_household']:.2f} cars each; "
              f"${c['a_household_a_year']:,.0f} a household on cars, ${c['a_car_a_year']:,.0f} a car "
              f"(${o[CASES[1]]['a_household_a_year']:,.0f} if every car is new)")
