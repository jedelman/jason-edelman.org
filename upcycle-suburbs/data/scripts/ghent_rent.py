"""Would rent come down in a car-free Ghent?

Jason, 12-13: "Hm. Would rent come down?" (after the ledger of more of everything with fewer cars). Three answers that
the model can give, and one it can't:

  today       what Ghent's renting households pay now: the American Community Survey's median gross rent in each block
              group (2019-2023), weighted by the renting households in Ghent's share of it, and their cars (tenure by
              vehicles available, B25044) at what a renting household spends a car a year (car_cost.py: CEX 2025 by
              tenure, $7,446; AAA's new car, $10,992, as the high case). Block group medians are averaged,
              not pooled, so it is a rough median.
  new homes   a new home on Ghent's own lots: the money model's building ($240,000) and the roll's land value under the
              lots the aerial counts (ghent_aerial.py), by each lot's share of its parcel. Its rent at the yield
              Norfolk's rentals earn (the money model's 11.2% of value), and held in common: paid off over 30 years at
              the public's rate or the Aaa price, run on the state housing agency's floor (infill_norfolk_books.py),
              with and without its vacancy and coverage cushions, and with the ground held by the trust for nothing.
  a household what a Ghent renting household pays today for rent and its cars, against a new home with no car; and the
              household that stays in its home and gives up its cars.
  the market  what happens to the rents of Ghent's existing homes is not modelled: new homes nearby pull rents down,
              and a greener, car-free Ghent with more shops pulls them up. The README sets the studies beside each other.
"""
import collections, csv, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.dirname(HERE)
RAW, OUT = os.path.join(DATA, "raw"), os.path.join(DATA, "output")
sys.path.insert(0, HERE)
import car_cost as CC
import ghent_buses as GB  # noqa: E402
import infill_norfolk_books as IB  # noqa: E402
import infill_norfolk as IN  # noqa: E402

IN_M2_PERSON, IN_HOME_PEOPLE = IN.M2_PERSON, IN.HOME_PEOPLE


def acs(table):
    return {r["GEO_ID"][-12:]: r for r in csv.DictReader(open(os.path.join(RAW, f"acs_{table}_bg.csv"), newline=""))}


def num(r, k):
    try:
        v = float(r[k])
    except (KeyError, TypeError, ValueError):
        return None
    return v if v >= 0 else None


def main():
    A = json.load(open(os.path.join(OUT, f"ghent_aerial{GB.AREA_TAG}.json")))
    M = json.load(open(os.path.join(OUT, "infill_norfolk_money.json")))
    car = CC.rate("renting")                                   # a renting household's car a year (car_cost.py)
    building = M["a_home"]["building"]
    h = M["todays_buses"]["the_same_home_held_in_common"]
    rates = {k: v["real_rate"] for k, v in h["running_costs_as_the_new_homes_share"].items() if isinstance(v, dict)}
    years = h["bond_years"]
    gross = M["todays_buses"]["a_household_in_a_new_home"]["that_yield"]
    norfolk_ground_a_home = M["todays_buses"]["the_ground"]["a_home"]

    # ---- today: Ghent's renters, block group by block group
    blocks, _ = GB.ghent_blocks()
    hh_in = collections.Counter()
    for g, _la, _lo, _p, hh in blocks:
        hh_in[g[:12]] += hh
    R, T, V, I = acs("b25064"), acs("b25003"), acs("b25044"), acs("b19013")
    rows, renters, rent_w, cars_r, owners, nocar = [], 0.0, 0.0, 0.0, 0.0, 0.0
    for bg, hh in hh_in.items():
        if hh == 0 or bg not in T:
            continue
        share = min(1.0, hh / max(num(T[bg], "B25003_E001") or 1, 1))
        r_hh, o_hh = (num(T[bg], "B25003_E003") or 0) * share, (num(T[bg], "B25003_E002") or 0) * share
        rent = num(R.get(bg, {}), "B25064_E001")
        rv = V.get(bg, {})
        r_cars = sum(k * (num(rv, f"B25044_E{c:03d}") or 0) for k, c in ((1, 11), (2, 12), (3, 13), (4, 14), (5, 15)))
        r_tot = num(rv, "B25044_E009") or 0
        nocar += (num(rv, "B25044_E010") or 0) * share
        rows.append({"block_group": bg, "share_in_ghent": share, "renting_households": r_hh, "owning_households": o_hh,
                     "median_gross_rent_a_month": rent, "margin": num(R.get(bg, {}), "B25064_M001"),
                     "cars_a_renting_household": r_cars / r_tot if r_tot else None,
                     "median_household_income": num(I.get(bg, {}), "B19013_E001")})
        renters += r_hh; owners += o_hh
        if rent:
            rent_w += rent * r_hh
        if r_tot:
            cars_r += r_cars / r_tot * r_hh
    rent_m = rent_w / sum(x["renting_households"] for x in rows if x["median_gross_rent_a_month"])
    cars_rh = cars_r / renters
    today = rent_m * 12 + cars_rh * car

    # Norfolk, the same way (every block group)
    nr = nw = 0.0
    for bg, r in R.items():
        if bg.startswith("51710") and bg in T and num(r, "B25064_E001"):
            n = num(T[bg], "B25003_E003") or 0
            nr += n; nw += num(r, "B25064_E001") * n
    norfolk_rent_m = nw / nr

    res_more = A["lots"]["homes_on_them"] / sum(hh_in.values())

    # ---- a new home on Ghent's lots
    L = A["lots"]
    ground = L["assessed_land_under_them"] / L["homes_on_them"]
    cost = building + ground

    def held(principal, r, cushions):
        debt = principal * IB.pay(r, years)
        if cushions:
            return (IB.VH_OPERATING_FLOOR + IB.VH_RESERVES + IB.VH_COVERAGE * debt) / (1 - IB.VH_VACANCY) + IB.UTILITIES_A_YEAR
        return IB.VH_OPERATING_FLOOR + IB.VH_RESERVES + debt + IB.UTILITIES_A_YEAR

    cases = {"at the yield Norfolk's rentals earn": cost * gross}
    for k, r in rates.items():
        cases[f"held in common, {k}, the state housing agency's floor"] = held(cost, r, False)
        cases[f"held in common, {k}, with its vacancy and coverage cushions"] = held(cost, r, True)
        cases[f"held in common, {k}, with the cushions, the ground the trust's for nothing"] = held(building, r, True)
    new = {k: {"a_year": v, "a_month": v / 12, "against_ghents_median_rent": v / 12 - rent_m,
               "against_a_ghent_renter_today_rent_and_cars_with_no_car": v - today} for k, v in cases.items()}
    today_new = rent_m * 12 + cars_rh * CC.NEW_CAR                 # the high case: every car costs what a new one does
    at_new = {"car_a_year": CC.NEW_CAR, "rent_and_cars_a_year": today_new, "of_it_cars": cars_rh * CC.NEW_CAR,
              "a_new_home_against_a_ghent_renter_today_rent_and_cars_with_no_car": {k: v - today_new for k, v in cases.items()},
              "a_renter_who_stays_and_gives_up_its_cars_a_month": cars_rh * CC.NEW_CAR / 12}

    # the same home for one person: 40 m2 (431 sq ft), the model's space a person. Building and ground scale with the
    # floor; the state floor's running costs and the utilities are a unit's, so they don't shrink (ours: rough)
    m2_home = IN_M2_PERSON * IN_HOME_PEOPLE
    LS = json.load(open(os.path.join(OUT, "living_space.json")))["a_small_place_of_ones_own"]
    studio = LS["median_gross_rent_studio_or_one_bedroom_let_in_the_last_year"]     # Norfolk, ACS PUMS 2020-2024
    small = {}
    for k, r in rates.items():
        for cush in (False, True):
            v = held(cost * IN_M2_PERSON / m2_home, r, cush)
            small[f"held in common, {k}" + (", with the cushions" if cush else ", the state housing agency's floor")] = {
                "a_year": v, "a_month": v / 12, "against_ghents_median_rent": v / 12 - rent_m,
                "against_a_studio_or_one_bedroom_let_in_norfolk_last_year": v / 12 - studio}
    # a yield on value leaves out a unit's fixed running costs, so it isn't priced for a home this small

    # what the studies (read at source; README) would do to Ghent's median rent, as sizes only: each is a near-versus-
    # farther comparison in another city, not a forecast for a whole neighbourhood changed at once
    studies = {"new homes, Li 2022 (New York; within 500 ft, a 10% larger stock, 1% lower rents), stretched to Ghent's +61%": -0.1 * res_more,
               "new homes, Asquith, Mast and Reed 2023 (11 cities, low-income tracts, within 250 m)": -0.06,
               "new homes, Pennington (San Francisco, within 500 m of a project), the high end": -0.023,
               "green axes, Barcelona (asking rents within 100 m; master's thesis)": 0.0845,
               "green axes, Barcelona (within 50 m)": 0.1514,
               "superblock, Poblenou (asking rents; master's thesis)": 0.0718}
    on_rent = {k: {"share": v, "a_month": v * rent_m, "a_year": v * rent_m * 12} for k, v in studies.items()}

    res = {
        "what": __doc__.strip().split("\n")[0],
        "ghent_today": {"renting_households": renters, "owning_households": owners, "renters_share": renters / (renters + owners),
                        "median_gross_rent_a_month": rent_m, "norfolk_median_gross_rent_a_month_same_way": norfolk_rent_m,
                        "against_norfolk": rent_m / norfolk_rent_m - 1,
                        "cars_a_renting_household": cars_rh, "renting_households_with_no_car": nocar,
                        "share_of_renters_with_no_car": nocar / renters, "rent_and_cars_a_year": today, "of_it_cars": cars_rh * car,
                        "block_groups": rows},
        "a_new_home_on_ghents_lots": {"building": building, "ground_assessed": ground,
                                      "ground_a_home_norfolk_average_in_the_infill_model": norfolk_ground_a_home,
                                      "homes": L["homes_on_them"], "lots_acres": L["counted_acres"],
                                      "home_m2": IN_M2_PERSON * IN_HOME_PEOPLE, "people": IN_HOME_PEOPLE, "rent": new,
                                      "a_one_person_home_40_m2": small,
                                      "norfolk_studio_or_one_bedroom_let_in_the_last_year_a_month": studio},
        "a_renter_who_stays_and_gives_up_its_cars": {"a_year": cars_rh * car, "a_month": cars_rh * car / 12,
                                                     "share_of_rent_and_cars": cars_rh * car / today},
        "at_a_new_cars_cost": at_new,
        "the_studies_sized_on_ghents_median_rent": on_rent,
        "stock": {"homes_today_census_2020": sum(hh_in.values()), "new_homes": L["homes_on_them"],
                  "more": L["homes_on_them"] / sum(hh_in.values())},
        "assume": {"car_a_year": car, "car_costs": CC.describe(), "yield": gross, "rates": rates, "bond_years": years,
                   "state_floor": {"operating": IB.VH_OPERATING_FLOOR, "reserves": IB.VH_RESERVES, "vacancy": IB.VH_VACANCY,
                                   "coverage": IB.VH_COVERAGE, "utilities_a_year": IB.UTILITIES_A_YEAR}},
        "note": "The market rents of Ghent's existing homes are not modelled. Block group medians are averaged, weighted by "
                "renting households, not pooled. The ground is the roll's land value, not what it would sell for once five "
                "floors are allowed on it.",
    }
    json.dump(res, open(os.path.join(OUT, f"ghent_rent{GB.AREA_TAG}.json"), "w"), indent=1)
    g = res["ghent_today"]
    print(f"Ghent renters {renters:.0f} of {renters + owners:.0f} households ({g['renters_share']:.0%}); median gross rent "
          f"${rent_m:,.0f}/mo (Norfolk ${norfolk_rent_m:,.0f}, {g['against_norfolk']:+.0%}); cars a renting household "
          f"{cars_rh:.2f}; rent and cars ${today:,.0f}/yr")
    print(f"new home: building ${building:,.0f} + Ghent ground ${ground:,.0f} (Norfolk average ${norfolk_ground_a_home:,.0f}); "
          f"{L['homes_on_them']:.0f} homes; stock +{res['stock']['more']:.0%}")
    for k, v in new.items():
        print(f"  {k}: ${v['a_month']:,.0f}/mo, vs Ghent median {v['against_ghents_median_rent']:+,.0f}/mo, "
              f"vs a renter today (rent+cars) {v['against_a_ghent_renter_today_rent_and_cars_with_no_car']:+,.0f}/yr")
    for k, v in small.items():
        print(f"  one person, 40 m2, {k}: ${v['a_month']:,.0f}/mo, vs Ghent median {v['against_ghents_median_rent']:+,.0f}/mo, "
              f"vs a Norfolk studio or one-bedroom let last year (${studio:,}) {v['against_a_studio_or_one_bedroom_let_in_norfolk_last_year']:+,.0f}/mo")
    print(f"renters with no car: {nocar:.0f} ({nocar / renters:.0%})")
    for k, v in on_rent.items():
        print(f"  {k}: {v['share']:+.1%}, ${v['a_month']:+,.0f}/mo")
    print(f"stays and gives up its cars: ${cars_rh * car:,.0f}/yr ({cars_rh * car / today:.0%} of rent and cars)")


if __name__ == "__main__":
    main()
