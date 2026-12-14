"""The builder's and the lender's ledger: a house at the edge against a home in the new city.

Jason, 12-12: "urban building has to beat rural land speculation for the people actually doing the building and the
people financing it." The plan has no rule that stops building at the edge ("We don't have the power to run an anti
sprawl measure yet"), so the test is whether building in the city pays the builder and the lender as well.

What this measures:
  1. The size of the work: homes permitted a year in the seven cities (Census Building Permits Survey, 2019 to 2024)
     against the homes the plan builds a year.
  2. Who builds today: residential builders and trades in the seven cities (County Business Patterns 2022).
  3. A house builder's ledger (NAHB Cost of Constructing a Home, 2024, a national average).
  4. Months to build, by size of building (Census Survey of Construction, South, 2025).
  5. Ours: the margin a city building needs to pay capital as well as the edge house does, by size of building,
     on leased ground and if the builder had to buy the land.
  6. The lender: the region's largest community bank's construction and land book, and the balance the plan's
     building would carry.
  7. An illustration only: what stopping house building at the edge would touch.

Figures marked "read at source" are constants here, with their sources in the README. Nothing is fetched.

Run:  python3 scripts/builders_ledger.py        (after actors.py and held_ground.py, with LAYOUT=five outputs)
"""
import csv
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "..", "raw")
OUT = os.path.join(HERE, "..", "output")

CITIES = {"710": "Norfolk", "810": "Virginia Beach", "550": "Chesapeake", "740": "Portsmouth", "800": "Suffolk",
          "650": "Hampton", "700": "Newport News"}
EDGE = ("Virginia Beach", "Chesapeake", "Suffolk")          # the three with open ground (held_ground.py)
BPS_YEARS = range(2019, 2025)

# --- read at source -------------------------------------------------------------------------------------------------
# NAHB, Cost of Constructing a Home 2024 (Table 1: single-family, national average of builders surveyed)
NAHB = {"finished_lot": 91_057.0, "construction": 428_215.0, "financing": 10_220.0, "overhead": 38_248.0,
        "marketing": 5_633.0, "commission": 18_955.0, "profit": 72_971.0, "price": 665_298.0,
        "lot_square_feet": 20_907.0, "finished_square_feet": 2_647.0, "profit_share_long_run_since_1998": 0.098}
# Census Bureau and HUD, Survey of Construction: average months, South, 2025 (relative standard error, percent)
SIZES = ["a house built for sale", "2 to 4 homes", "5 to 9 homes", "10 to 19 homes", "20 homes or more"]
START_TO_DONE = {"a house built for sale": (5.5, 4), "2 to 4 homes": (7.8, 12), "5 to 9 homes": (13.2, 21),
                 "10 to 19 homes": (15.3, 23), "20 homes or more": (18.4, 3)}
PERMIT_TO_START = {"a house built for sale": (1.6, 13), "2 to 4 homes": (2.0, 32), "5 to 9 homes": (3.7, 22),
                   "10 to 19 homes": (2.3, 18), "20 homes or more": (3.4, 6)}
START_TO_DONE_US = {"a house built for sale": 6.1, "2 to 4 homes": 12.7, "5 to 9 homes": 19.0, "10 to 19 homes": 16.3,
                    "20 homes or more": 19.1}
# Virginia Housing, Federal Housing Credit Manual 2025, sections 6.3.8 and 6.4
VH_CONTRACTOR_CAP = 0.14            # builder's overhead, profit and general requirements, of structures and land
VH_DEVELOPER_SCALE = [(1e6, 0.15), (10e6, 0.12), (float("inf"), 0.08)]   # of total development cost, cumulative
VH_DEVELOPER_CAP = 0.15
# TowneBank, quarterly report for 30 September 2026 (thousands of dollars, the whole company)
TOWNE = {"loans": {"construction and land development": 1_405_069.0, "multi-family": 866_534.0,
                   "residential 1-4 family": 2_288_956.0, "commercial real estate, not owner occupied": 4_242_916.0},
         "allowance": {"construction and land development": 18_691.0, "multi-family": 6_219.0,
                       "residential 1-4 family": 36_094.0, "commercial real estate, not owner occupied": 32_988.0},
         # the construction and land book by kind: (whole company, Virginia and north-east North Carolina)
         "book": {"residential construction": (297_268.0, 140_066.0), "improved lots": (182_183.0, 122_154.0),
                  "raw land": (158_944.0, 96_521.0), "land development": (154_174.0, 120_232.0),
                  "construction-to-perm": (68_923.0, 24_176.0), "presold residential construction": (49_520.0, 33_457.0),
                  "all other": (513_237.0, 222_908.0)},
         "book_total": (1_424_249.0, 759_514.0)}
LAND_KINDS = ("improved lots", "raw land", "land development")


def permits():
    """Homes permitted a year and their declared construction value, by city, averaged over BPS_YEARS."""
    out = {}
    for yr in BPS_YEARS:
        with open(os.path.join(RAW, "bps", f"co{yr}a.txt"), encoding="latin-1") as fh:
            for r in csv.reader(fh):
                if len(r) > 17 and r[1].strip() == "51" and r[2].strip() in CITIES:
                    v = [float(x) for x in r[6:18]]             # buildings, units, value for 1, 2, 3-4, 5+ units
                    t = out.setdefault(CITIES[r[2].strip()], [0.0] * 12)
                    for i, x in enumerate(v):
                        t[i] += x / len(BPS_YEARS)
    return {c: {"houses": t[1], "houses_value": t[2], "in_buildings_of_2_to_4": t[4] + t[7],
                "in_buildings_of_2_to_4_value": t[5] + t[8], "in_buildings_of_5_or_more": t[10],
                "in_buildings_of_5_or_more_value": t[11], "homes": t[1] + t[4] + t[7] + t[10],
                "value": t[2] + t[5] + t[8] + t[11]} for c, t in out.items()}


def builders():
    """Construction firms and workers in the seven cities (County Business Patterns 2022)."""
    want = {"23----": "all construction", "2361//": "residential building", "2362//": "other building",
            "238///": "specialty trades"}
    out = {v: {"firms": 0.0, "with_fewer_than_five": 0.0, "workers": 0.0, "payroll": 0.0} for v in want.values()}
    with open(os.path.join(RAW, "reach", "cbp", "cbp22co.txt")) as fh:
        rd = csv.reader(fh)
        ix = {k: i for i, k in enumerate(next(rd))}
        for r in rd:
            if r[ix["fipstate"]] == "51" and r[ix["fipscty"]] in CITIES and r[ix["naics"]] in want:
                o = out[want[r[ix["naics"]]]]
                o["firms"] += float(r[ix["est"]])
                o["with_fewer_than_five"] += float(r[ix["n<5"]]) if r[ix["n<5"]] != "N" else 0.0
                o["workers"] += float(r[ix["emp"]])
                o["payroll"] += float(r[ix["ap"]]) * 1000.0
    return out


def developer_fee(cost):
    """Virginia Housing's sliding cap on a developer's fee for a building of a given total cost."""
    fee, low = 0.0, 0.0
    for top, rate in VH_DEVELOPER_SCALE:
        fee += max(0.0, min(cost, top) - low) * rate
        low = top
    return min(fee, VH_DEVELOPER_CAP * cost)


def main():
    P = permits()
    A = json.load(open(os.path.join(OUT, "actors_five.json")))["step_1_played"]["lease_to_builders"]
    H = json.load(open(os.path.join(OUT, "held_ground.json")))
    build, land, year = A["a_homes_building_cost"], A["land_under_a_home_after_the_move"], A["building_a_year"]

    # 1. the size of the work
    tot = {k: sum(c[k] for c in P.values()) for k in next(iter(P.values()))}
    edge = {k: sum(P[c][k] for c in EDGE) for k in ("houses", "houses_value")}
    work = {"today_a_year": {"by_city": P, "seven_cities": tot, "years": f"{BPS_YEARS[0]} to {BPS_YEARS[-1]}",
                             "houses_in_the_three_cities_with_open_ground": edge},
            "the_plan_a_year": {"homes": year / build, "building": year},
            "the_plan_over_today": {"homes": year / build / tot["homes"], "declared_value": year / tot["value"]},
            "note": "Permit values are what applicants declare and leave out land; they read low against what a "
                    "home costs to build, so the value multiple reads high."}

    # 3. the house builder's ledger
    n = NAHB
    house = {**{k: n[k] for k in ("finished_lot", "construction", "financing", "overhead", "marketing", "commission",
                                  "profit", "price")},
             "share_of_price": {k: n[k] / n["price"] for k in ("finished_lot", "construction", "financing", "overhead",
                                                              "marketing", "commission", "profit")},
             "profit_over_construction": n["profit"] / n["construction"],
             "profit_and_financing_over_construction": (n["profit"] + n["financing"]) / n["construction"],
             "lot_over_construction": n["finished_lot"] / n["construction"],
             "lot_acres": n["lot_square_feet"] / 43_560.0,
             "profit_share_long_run_since_1998": n["profit_share_long_run_since_1998"]}
    vb = H["cities"]["Virginia Beach"]["house_lots"]["by_decade_built"]
    recent = [vb[k] for k in ("2000s", "2010s", "2020s")]
    house["a_virginia_beach_lot_built_on_since_2000"] = {
        "lots": sum(d["lots"] for d in recent), "assessed_land_a_lot": sum(d["land_value"] for d in recent) / sum(d["lots"] for d in recent),
        "acres_a_lot": sum(d["acres"] for d in recent) / sum(d["lots"] for d in recent),
        "times_the_surveys_lot": sum(d["land_value"] for d in recent) / sum(d["lots"] for d in recent) / n["finished_lot"],
        "note": "Today's assessed land value, not what the builder paid."}

    # 5. capital at work, by one rule on both sides (ours): the lot from permit to completion, the building drawn
    #    evenly from start to completion
    b0, p0 = START_TO_DONE[SIZES[0]][0], PERMIT_TO_START[SIZES[0]][0]
    cap_edge = n["finished_lot"] * (p0 + b0) / 12 + n["construction"] * 0.5 * b0 / 12
    paid_edge = n["profit"] + n["financing"]
    rate = paid_edge / cap_edge
    rate_long_run = (n["profit_share_long_run_since_1998"] * n["price"] + n["financing"]) / cap_edge
    match = {}
    for s in SIZES[1:]:
        b, p = START_TO_DONE[s][0], PERMIT_TO_START[s][0]
        cy = 0.5 * b / 12                                               # dollar-years per dollar of building, leased
        cy_land = cy + land / build * (p + b) / 12                      # if the builder had to buy the land as well
        match[s] = {"months_start_to_completion": b, "relative_standard_error_percent": START_TO_DONE[s][1],
                    "months_united_states": START_TO_DONE_US[s],
                    "times_the_houses_months": b / b0,
                    "margin_on_building_cost_to_match_the_house": rate * cy,
                    "margin_to_match_at_the_long_run_profit": rate_long_run * cy,
                    "dollars_a_home": rate * cy * build,
                    "margin_to_match_if_the_builder_bought_the_land": rate * cy_land,
                    "the_lease_saves_of_building_cost": rate * (cy_land - cy)}
    capital = {"rule": "Capital at work is the lot from permit to completion plus half the building cost from start to "
                       "completion. Paid to capital is the builder's profit plus financing cost. Sale and lease-up time, "
                       "land held before the permit, tax and risk are left out on both sides, so read the ratios and "
                       "not the rate.",
               "the_house": {"months_start_to_completion": b0, "months_permit_to_start": p0,
                             "capital_at_work_dollar_years": cap_edge, "paid_to_capital": paid_edge,
                             "a_year_on_capital_at_work": rate, "at_the_long_run_profit": rate_long_run,
                             "profit_and_financing_over_construction": paid_edge / n["construction"]},
               "a_city_building_on_leased_ground": match}

    # what regulated housing may pay those who build it in Virginia
    vh = {"contractors_overhead_profit_and_general_requirements_cap": VH_CONTRACTOR_CAP,
          "developers_fee_cap": {f"a building of {k} homes": developer_fee(k * build) / (k * build) for k in (4, 12, 30, 100)},
          "note": "Caps for tax-credit housing. General requirements are site costs, not profit. The developer's fee is "
                  "on total development cost; here the building cost stands in for it."}

    # 6. the lender
    t = TOWNE
    land_co = sum(t["book"][k][0] for k in LAND_KINDS)
    land_va = sum(t["book"][k][1] for k in LAND_KINDS)
    bal = {s: year * 0.5 * START_TO_DONE[s][0] / 12 for s in SIZES[1:]}
    houses_bal = tot["houses_value"] * 0.5 * b0 / 12
    lender = {
        "the_bank": {
            "construction_and_land_book": {"whole_company": t["book_total"][0] * 1000, "virginia_and_ne_north_carolina": t["book_total"][1] * 1000},
            "of_it_lent_on_land": {"whole_company": land_co * 1000, "share": land_co / t["book_total"][0],
                                   "virginia_and_ne_north_carolina": land_va * 1000, "share_there": land_va / t["book_total"][1],
                                   "kinds": list(LAND_KINDS)},
            "reserve_against_loans": {k: t["allowance"][k] / t["loans"][k] for k in t["loans"]},
            "note": "TowneBank's quarterly report for 30 September 2026. Multi-family is loans on standing apartment "
                    "buildings, not on building them."},
        "the_plans_building_balance": {s: {"average_balance": v, "times_the_banks_book_here": v / (t["book_total"][1] * 1000)}
                                       for s, v in bal.items()},
        "todays_house_building_balance_seven_cities": houses_bal,
        "land_the_builders_need_not_finance_a_year": A["land_the_builders_need_not_finance_a_year"],
        "note": "Balances assume every building dollar is borrowed and drawn evenly, so they are the most a lender "
                "could have out, at the building's declared or modelled cost."}

    # 7. an illustration only (Jason: "purely an illustrative exercise")
    game = H["the_land_game_and_the_city"]
    illustration = {
        "if_no_house_were_built_in_the_three_cities_with_open_ground": {
            "houses_a_year": edge["houses"], "declared_value_a_year": edge["houses_value"],
            "share_of_the_plans_homes_a_year": edge["houses"] / (year / build),
            "share_of_the_plans_building_a_year": edge["houses_value"] / year},
        "assessed_above_farm_value_two_cities": game["assessed_above_farm_value_two_cities"],
        "note": "Not a rule in the model and not in anyone's power to set here. Every permitted house is counted as "
                "built on open ground, so the first two lines are ceilings."}

    out = {"what": "A house at the edge against a home in the new city, for the builder and the lender.",
           "a_home_in_the_plan": {"building_cost": build, "land_under_it_after_the_move": land,
                                  "land_share_if_bought": land / (land + build)},
           "the_work": work, "who_builds_today_2022": builders(), "a_house_builders_ledger": house,
           "capital_at_work": capital, "what_virginia_caps_for_tax_credit_housing": vh, "the_lender": lender,
           "illustration_only": illustration}
    json.dump(out, open(os.path.join(OUT, "builders_ledger.json"), "w"), indent=1)

    M = lambda x: f"${x / 1e6:,.0f}M"
    w = work
    print(f"the work: today {tot['homes']:,.0f} homes a year ({tot['houses']:,.0f} houses, {tot['in_buildings_of_5_or_more']:,.0f} in buildings of 5+), "
          f"{M(tot['value'])} declared; the plan {w['the_plan_a_year']['homes']:,.0f} homes, {M(year)}: "
          f"{w['the_plan_over_today']['homes']:.1f} times the homes, {w['the_plan_over_today']['declared_value']:.1f} times the declared value")
    print(f"  houses in the three cities with open ground: {edge['houses']:,.0f} a year, {M(edge['houses_value'])}")
    for k, v in out["who_builds_today_2022"].items():
        print(f"  {k}: {v['firms']:,.0f} firms ({v['with_fewer_than_five']:,.0f} under five workers), {v['workers']:,.0f} workers, payroll {M(v['payroll'])}")
    print(f"the house: lot {house['share_of_price']['finished_lot']:.1%} of price, profit {house['share_of_price']['profit']:.1%} "
          f"({house['profit_over_construction']:.1%} of construction); profit and financing {house['profit_and_financing_over_construction']:.1%} of construction")
    r = house["a_virginia_beach_lot_built_on_since_2000"]
    print(f"  a Virginia Beach lot built on since 2000: ${r['assessed_land_a_lot']:,.0f} ({r['times_the_surveys_lot']:.1f} times the survey's lot), {r['acres_a_lot']:.2f} acre")
    print(f"capital at work, the house: ${cap_edge:,.0f} dollar-years, paid ${paid_edge:,.0f}: {rate:.1%} a year ({rate_long_run:.1%} at the long-run profit)")
    for s, v in match.items():
        print(f"  {s}: {v['months_start_to_completion']} months ({v['times_the_houses_months']:.1f} times the house's); margin to match "
              f"{v['margin_on_building_cost_to_match_the_house']:.1%} of building cost (${v['dollars_a_home']:,.0f} a home); "
              f"{v['margin_to_match_if_the_builder_bought_the_land']:.1%} if the land were bought")
    print("Virginia Housing caps: contractor", VH_CONTRACTOR_CAP, "developer", {k: round(v, 3) for k, v in vh["developers_fee_cap"].items()})
    lb = lender["the_bank"]
    print(f"the bank: construction and land book {M(lb['construction_and_land_book']['whole_company'])} "
          f"({M(lb['construction_and_land_book']['virginia_and_ne_north_carolina'])} here); on land {lb['of_it_lent_on_land']['share']:.1%} "
          f"({lb['of_it_lent_on_land']['share_there']:.1%} here, {M(lb['of_it_lent_on_land']['virginia_and_ne_north_carolina'])}); "
          f"reserves {{k: round(v, 4) for k, v in lb['reserve_against_loans'].items()}}".replace("{k: round(v, 4) for k, v in lb['reserve_against_loans'].items()}", str({k: round(v, 4) for k, v in lb["reserve_against_loans"].items()})))
    for s, v in lender["the_plans_building_balance"].items():
        print(f"  the plan's building balance, {s}: {M(v['average_balance'])} ({v['times_the_banks_book_here']:.1f} times the bank's book here)")
    print(f"  today's house-building balance, seven cities: {M(houses_bal)}")
    i = illustration["if_no_house_were_built_in_the_three_cities_with_open_ground"]
    print(f"illustration: {i['houses_a_year']:,.0f} houses a year, {M(i['declared_value_a_year'])}: {i['share_of_the_plans_homes_a_year']:.1%} of the plan's homes, "
          f"{i['share_of_the_plans_building_a_year']:.1%} of its building")


if __name__ == "__main__":
    main()
