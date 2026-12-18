"""Norfolk alone: the city's books on the infill path, and a renting household's first year.

Jason, 12-12: "Renters live year to year so it has to be a clear win for them, otherwise this is just gentrification."
And: "Let's look at second order effects and how it changes the city's budget and capital allocation - we might be able
to capitalize or subsidize there."

Reads what the path leaves on the ground (infill_norfolk_city.py), what it costs (infill_norfolk_money.py) and the
city's adopted budget (figures typed below with their pages), and writes, for each bus service:

  the_citys_year   each line of the city's own budget that the path moves, at the end state, a year: the tax on the new
                   buildings against the tax on the homes left; the car tax; local streets and the state's street
                   payment; fire stations; buses; school buses; storm water. Each line says whether it is measured, a
                   rule, or an if.
  capital          the building against the city's capital plan and its debt.
  the_renter       a renting household's year one in a new home with no car, under a landlord's return, at what
                   Norfolk's newest homes rent for now, and held in common; what each thing the city could put in is
                   worth to that household a year; and what it would cost the city across every renting household
                   that moves.

The bases are left out of every score (Jason, 12-12: "We can ignore the bases").

    python3 data/scripts/infill_norfolk_city.py
    python3 data/scripts/infill_norfolk_money.py
    python3 data/scripts/infill_norfolk_books.py        # writes output/infill_norfolk_books.json
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import car_cost as CC
import tax_bill as TB

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "output")
SERVICES = ("todays_buses", "every_15_minutes")

RATE = 1.23 / 100                       # real estate tax per $100 of assessed value (FY2026 ordinance; README)
# Streets (README, Study 1 and the tax bill): the city's own figures, and the state's payment
CITY_LANE_MILES = 2_186
RESURFACE_A_LANE_MILE = 120_000
ASPHALT_LIFE_YEARS = (8, 12)
RESURFACING_SPENT_A_YEAR = 6_000_000
STREET_AID_A_LOCAL_LANE_MILE = 16_907   # collectors and local streets, proposed FY2027 (CTB, May 2026)
# Norfolk's FY2027 Adopted Budget, Central and Outside Agency Appropriations (pp. 388-389), Hampton Roads Transit
HRT_REGULAR_BUS = {"FY2026 adopted": 8_937_039, "FY2027 adopted": 10_034_158}
HRT_LIGHT_RAIL_FY2027 = 8_295_672
# Auditor of Public Accounts, Comparative Report of Local Government Revenues and Expenditures, FY2022 (raw/flows/apa22.xlsx)
APA_PERSONAL_PROPERTY_GENERAL = 63_099_000      # Exhibit B, Norfolk: "Personal Property - General" (rounded to $1,000 here)
APA_PUPIL_TRANSPORTATION = 13_200_000           # Exhibit C6, Norfolk: "Pupil Transportation Services" (rounded to $100,000)
APA_GROSS_DEBT = 2_119_500_000                  # Exhibit G, Norfolk: gross debt, of it enterprise activities $580.6M
# American Community Survey 2024, 1-year, Norfolk city: B25111 (median gross rent by year structure built), B25036
# (renting households by year built), B25058 (median contract rent)
RENT_MEDIAN_ALL = 1_417
RENT_MEDIAN_BUILT_2020_ON = 1_959
RENTERS_IN_HOMES_BUILT_2020_ON = 1_076
CONTRACT_RENT_MEDIAN = 1_246
UTILITIES_A_YEAR = (RENT_MEDIAN_ALL - CONTRACT_RENT_MEDIAN) * 12      # gross less contract, on medians: a rough figure
# Virginia Housing, Federal Housing Credit Manual (1/1/2025), 6.3 Reservation Specifications: what the state's housing
# agency makes an affordable building's budget carry
VH_OPERATING_FLOOR = 4_500            # 6.3.3: "at least $4,500 per unit excluding replacement reserves and assuming the
                                      #         tenant is paying own utilities"
VH_RESERVES = 250                     # 6.3.4: "$250 per unit for new construction"
VH_VACANCY = 0.07                     # 6.3.2: "7% of gross potential income or market vacancies"
VH_COVERAGE = 1.15                    # 6.3.6: "A minimum of 1.15 in year one is preferred"
# Norfolk's FY2027 Adopted Budget, read in its own text
CIP_FY2027 = {"General Fund": 176_197_112, "Norfolk Public Schools": 74_552_781, "Parking Fund": 2_250_000,
              "Storm Water Fund": 1_315_200, "Wastewater Fund": 23_000_000, "Water Fund": 74_900_000}
CIP_FIVE_YEARS = {"General Fund": 439_132_122, "Norfolk Public Schools": 183_552_781, "Parking Fund": 11_150_000,
                  "Storm Water Fund": 34_415_200, "Wastewater Fund": 110_000_000, "Water Fund": 390_200_000}
#   "FY 2027 - 2031 Adopted Capital Improvement Plan - Fund Summary" (Capital Improvement Plan section): total
#   $352,215,093 in FY2027 and $1,168,450,103 over five years
BONDED_DEBT_END_FY2026 = 1_447_469_965          # Budget Overview, Outstanding Debt: "including revenue bonds"
FLOODWALL_APPROPRIATED = [35_000_000, 56_628_800, 36_000_000, 31_579_087, 25_000_000]   # CSRM, FY2023 to FY2027 adopted
FLOODWALL_OF_IT_STATE = [0, 24_628_800, 25_000_000, 0, 25_000_000]
FIRE_STATION_9 = 11_000_000                     # CIP: "Replace Fire Station 9", total
STORM = {"fund": 25_899_176,                    # Storm Water Management, FY2027 adopted (pp. 446-447): all of it charges
         "debt_service": 9_199_201, "operations_and_maintenance": 6_689_161, "street_sweeping": 4_336_169,
         "fee_a_month": 15.12,                  # fee schedule: Residential $15.12/month; Commercial $15.12/month per
         "commercial_sq_ft": 2_000}             #   2,000 sq. ft. (FY2026: $14.59)
PARKING = {"fund": 25_083_900, "charges": 17_631_420, "fines": 3_462_480, "debt_service": 9_488_537,
           "spaces": 18_000, "garages": 14, "lots": 10}    # Parking Facilities Fund, FY2027 adopted (pp. 441-442)
REFUSE_A_MONTH = 33.51                          # fee schedule: residential, four units or fewer, a unit a month
# The City's facility listing (norfolk.gov): Fire Stations 1, 2, 4, 6 to 16; police First and Second Precincts
FIRE_STATIONS = 14
POLICE_PRECINCTS = 2


def load(name):
    return json.load(open(os.path.join(OUT, name)))


def pay(rate, years):
    """Level yearly payment on a dollar."""
    return rate / (1 - (1 + rate) ** -years)


def main():
    G, M, N = load("infill_norfolk_city.json"), load("infill_norfolk_money.json"), load("infill_norfolk.json")
    nf = M["norfolk"]
    hh = load("flows_five.json")["households"]["by_city"]["Norfolk"]
    renter_share = hh["renters"] / (hh["renters"] + hh["owners"])
    out = {"what": "Norfolk alone: the city's books on the infill path, and a renting household's first year.",
           "norfolk": {"general_fund_fy2026": TB.GF_TOTAL, "raised_itself": TB.GF_TOTAL - TB.COMMONWEALTH - TB.FEDERAL - TB.OTHER_SOURCES,
                       "real_property_tax": TB.REAL_PROPERTY, "taxable_value_on_the_roll": G["norfolk"]["all_taxable"],
                       "fire_rescue": TB.FIRE, "police": TB.POLICE, "street_aid_from_the_state": TB.STREET_AID,
                       "street_operating": TB.PUBLIC_WORKS + TB.TRANSPORTATION, "general_capital_plan_fy2026": TB.CIP_GENERAL,
                       "street_items_in_it": TB.CIP_STREETS, "go_debt_service": TB.DEBT_GO, "lane_miles_the_city_keeps": CITY_LANE_MILES,
                       "local_lane_miles_on_the_map": G["norfolk"]["local_lane_miles"],
                       "hrt_regular_bus_service": HRT_REGULAR_BUS, "hrt_light_rail_fy2027": HRT_LIGHT_RAIL_FY2027,
                       "personal_property_tax_general_fy2022": APA_PERSONAL_PROPERTY_GENERAL,
                       "pupil_transportation_fy2022": APA_PUPIL_TRANSPORTATION, "gross_debt_fy2022": APA_GROSS_DEBT,
                       "renting_share_of_households": renter_share,
                       "capital_plan_fy2027": CIP_FY2027, "capital_plan_five_years": CIP_FIVE_YEARS,
                       "bonded_debt_end_fy2026": BONDED_DEBT_END_FY2026,
                       "floodwall_appropriated_fy2023_to_fy2027": sum(FLOODWALL_APPROPRIATED),
                       "of_it_state_money": sum(FLOODWALL_OF_IT_STATE),
                       "fire_stations": FIRE_STATIONS, "fire_rescue_a_station": TB.FIRE / FIRE_STATIONS,
                       "replacing_fire_station_9": FIRE_STATION_9, "police_precincts": POLICE_PRECINCTS,
                       "storm_water": STORM, "parking": PARKING}}
    for s in SERVICES:
        g, m, n = G[s], M[s], N[s]["plus_public_things_parks_until_none_are_short"]
        L, Q = g["left"], g["left, fewer than ten jobs on the block"]
        homes = m["homes"]
        # ---- tax
        new_tax = m["the_citys_tax_on_the_buildings_a_year_gross"]
        left_tax = L["home_taxable"] * RATE
        left_land_tax = L["home_land_value"] * (L["home_taxable"] / L["home_value"]) * RATE
        tax = {"on_the_new_buildings": new_tax, "on_the_homes_left_today": left_tax, "of_it_on_their_land": left_land_tax,
               "net_if_the_homes_left_are_worth_nothing": new_tax - left_tax,
               "net_if_their_land_keeps_its_value": new_tax - (left_tax - left_land_tax),
               "homes_left_share_of_the_citys_taxable_value": L["home_taxable"] / G["norfolk"]["all_taxable"],
               "homes_left": {"parcels": L["home_parcels"], "assessed": L["home_value"], "of_it_land": L["home_land_value"]}}
        # ---- cars
        cars_gone = m["households_who_newly_pass"]                                   # one car each: an if
        car_tax = {"cars_given_up_if_each_household_that_newly_passes_gives_up_one": cars_gone,
                   "share_of_norfolks_cars": cars_gone / nf["cars"],
                   "car_tax_at_most": APA_PERSONAL_PROPERTY_GENERAL * cars_gone / nf["cars"]}
        # ---- streets
        def lanes(x):
            lm = x["local_lane_miles"]
            return {"local_lane_miles": lm, "share_of_local_lane_miles": lm / G["norfolk"]["local_lane_miles"],
                    "the_states_payment_for_them": lm * STREET_AID_A_LOCAL_LANE_MILE,
                    "resurfacing_the_asphalts_life_would_take_a_year": [lm * RESURFACE_A_LANE_MILE / y for y in ASPHALT_LIFE_YEARS[::-1]]}
        streets = {"on_every_block_left": lanes(L), "on_blocks_left_with_fewer_than_ten_jobs": lanes(Q),
                   "jobs_that_stay_on_blocks_left": L["jobs"], "share_of_norfolks_jobs": L["jobs"] / G["norfolk"]["jobs"],
                   "arterial_miles_on_blocks_left": L["street_miles"]["arterial or collector"],
                   "city_sewer_miles_on_blocks_left": L["city_gravity_sewer_feet"] / 5280,
                   "share_of_city_sewer": L["city_gravity_sewer_feet"] / G["norfolk"]["city_gravity_sewer_feet"],
                   "the_citys_own_money_in_street_operating": TB.PUBLIC_WORKS + TB.TRANSPORTATION - TB.STREET_AID}
        # ---- fire
        f = g["stations"]
        need = f["fewest_stations_for_the_reach_todays_stations_give"]
        fire = {"sites_for_todays_reach": need, "sites_for_99_in_100": f["fewest_stations_for_99_in_100"],
                "lived_in_squares": f["lived_in_squares"],
                "reach_today_and_after_from_todays_stations": f["residents_within_reach_of_a_fire_station"],
                "ceiling_if_spending_followed_sites": TB.FIRE * (1 - need["after"] / need["today"]),
                "floor": 0.0}
        # ---- buses
        b = M["buses"]["a_year"]
        city_share = HRT_REGULAR_BUS["FY2027 adopted"] / b["norfolks_part_today"]
        buses = {"norfolk_pays_hrt_for_regular_bus_service": HRT_REGULAR_BUS["FY2027 adopted"],
                 "running_cost_of_the_bus_hours_in_norfolk_today": b["norfolks_part_today"],
                 "the_citys_share_of_it": city_share,
                 "added_for_every_15_minutes": b["added_in_norfolk"] if s == "every_15_minutes" else 0.0,
                 "the_citys_part_at_todays_share": b["added_in_norfolk"] * city_share if s == "every_15_minutes" else 0.0}
        # ---- the surfaces left, for storm water
        sa = L["surfaces_acres"]
        hard = {"home_roofs": sa["roof of a home"], "driveways": sa["driveway"], "local_streets": sa["local street"],
                "local_streets_on_quiet_blocks": Q["surfaces_acres"]["local street"], "parking_lots": sa["parking lot"],
                "sidewalks": sa["sidewalk"], "arterials": sa["arterial"], "other_roofs": sa["other roof"],
                "homes_roofs_and_driveways_share_of_norfolks_hard_ground": (sa["roof of a home"] + sa["driveway"])
                / sum(G["norfolk"]["surfaces_acres"].values()),
                "norfolks_hard_ground_acres": sum(G["norfolk"]["surfaces_acres"].values())}
        # ---- storm water: what the fund collects and what follows the footprint
        lane_share = L["local_lane_miles"] / CITY_LANE_MILES
        lane_share_q = Q["local_lane_miles"] / CITY_LANE_MILES
        lot_sq_ft_a_home = 43_560 / (homes / n["moved"]["acres_of_lots"])
        roof_fee = STORM["fee_a_month"] * (lot_sq_ft_a_home * 0.5) / STORM["commercial_sq_ft"]
        storm = {"fees_the_homes_left_pay_at_the_residential_rate": homes * STORM["fee_a_month"] * 12,
                 "fees_if_the_new_buildings_are_billed_by_their_roofs": homes * roof_fee * 12,
                 "roof_sq_ft_a_new_home": lot_sq_ft_a_home * 0.5,
                 "street_sweeping_on_local_streets_left": [STORM["street_sweeping"] * lane_share_q, STORM["street_sweeping"] * lane_share],
                 "share_of_the_fund_that_is_debt": STORM["debt_service"] / STORM["fund"],
                 "roofs_and_driveways_of_homes_left_acres": sa["roof of a home"] + sa["driveway"],
                 "pocket_park_acres": n["pocket_park_acres"]}
        parking = {"debt_service_share_of_the_fund": PARKING["debt_service"] / PARKING["fund"],
                   "share_of_norfolks_cars_gone_if_one_each": cars_gone / nf["cars"]}
        # ---- the year, low and high
        lo = (tax["net_if_the_homes_left_are_worth_nothing"] - car_tax["car_tax_at_most"] - buses["added_for_every_15_minutes"])
        hi = (tax["net_if_their_land_keeps_its_value"] + fire["ceiling_if_spending_followed_sites"]
              - buses["the_citys_part_at_todays_share"])
        fire.update(stations=FIRE_STATIONS, a_station_a_year=TB.FIRE / FIRE_STATIONS,
                    osm_stations_on_blocks_left=f["where_they_stand"]["fire_station"]["left"])
        year = {"tax": tax, "cars": car_tax, "streets": streets, "fire": fire, "buses": buses, "storm_water": storm, "parking": parking,
                "hard_ground_on_blocks_left_acres": hard,
                "schools": {"pupil_transportation_fy2022": APA_PUPIL_TRANSPORTATION,
                            "residents_within_a_miles_walk_of_a_school": f["residents_within_a_miles_walk_of_a_school"]},
                "the_sea": g["the_sea"],
                "the_general_funds_year_low_and_high": [lo, hi],
                "what_is_in_low_and_high": "low: the homes left worth nothing, the car tax at its most, the city paying for all the "
                                           "added buses, no saving on fire. high: their land keeps its value, fire spending follows "
                                           "sites, the city pays today's share of the added buses, no car tax lost. Streets are in "
                                           "neither: the state's payment and the spending fall together."}
        # ---- capital
        build = m["the_building"]["at_the_models_home"]
        per_year = m["the_pace"]["homes_a_year_to_finish_in_the_term"]
        general5 = CIP_FIVE_YEARS["General Fund"]
        tenth = 0.1 * general5 / 5
        rates = {k: v["real_rate"] for k, v in m["the_same_home_held_in_common"]["running_costs_as_the_new_homes_share"].items()
                 if isinstance(v, dict)}
        years = m["the_same_home_held_in_common"]["bond_years"]
        capital = {"the_building": build, "times_the_five_year_general_capital_plan": build / general5,
                   "times_every_fund_in_the_five_year_plan": build / sum(CIP_FIVE_YEARS.values()),
                   "times_the_citys_bonded_debt": build / BONDED_DEBT_END_FY2026,
                   "general_capital_plan_a_year_over_five": general5 / 5,
                   "homes_a_year_at_the_pace": per_year, "building_a_year_at_the_pace": per_year * M["a_home"]["building"],
                   "a_tenth_of_the_general_capital_plan_a_home_built": tenth / per_year,
                   "what_that_takes_off_a_households_year": {k: tenth / per_year * pay(r, years) for k, r in rates.items()}}
        # ---- the renter
        h = m["the_same_home_held_in_common"]
        today = h["what_a_renting_household_pays_today_for_rent_and_its_cars"]
        cars = h["cars_a_renting_household"] * CC.rate("renting")       # a renting household's cars a year (car_cost.py)
        renting_movers = homes * renter_share
        home = m["a_household_in_a_new_home"]["building_and_ground"]
        ground = m["the_ground"]["a_home"]
        cases = {"a landlord's return": h["at_the_yield_norfolks_rentals_earn"]["a_year"]}
        for rc, label in (("running_costs_as_the_new_homes_share", "running costs as a new home's share"),
                          ("running_costs_as_an_existing_rentals_dollars", "running costs as an existing rental's")):
            for k, v in h[rc].items():
                if isinstance(v, dict):
                    cases[f"held in common, {k}, {label}"] = v["a_year_while_the_bonds_run"]
        for k, r in rates.items():                                    # the state housing agency's floor, two ways
            debt = home * pay(r, years)
            cases[f"held in common, {k}, the state housing agency's floor for running costs"] = \
                VH_OPERATING_FLOOR + VH_RESERVES + debt + UTILITIES_A_YEAR
            cases[f"held in common, {k}, that floor with its vacancy and coverage cushions"] = \
                (VH_OPERATING_FLOOR + VH_RESERVES + VH_COVERAGE * debt) / (1 - VH_VACANCY) + UTILITIES_A_YEAR
        levers = {"no_tax_on_the_building": M["a_home"]["tax_a_year_on_the_building"],
                  "the_ground_for_nothing": {k: ground * pay(r, years) for k, r in rates.items()},
                  "each_10000_of_capital_put_in": {k: 10_000 * pay(r, years) for k, r in rates.items()},
                  "the_buses_if_households_paid_for_them": -M["buses"]["a_year"]["added_in_norfolk"] / nf["households"]
                  if s == "every_15_minutes" else 0.0}
        new_median = RENT_MEDIAN_BUILT_2020_ON * 12
        renter = {"today_rent_and_cars": today, "of_it_cars": cars, "renting_households_that_move": renting_movers,
                  "year_one_in_a_new_home_with_no_car": {k: {"a_year": v, "against_today": v - today,
                                                             "across_every_renting_household_that_moves": (v - today) * renting_movers}
                                                         for k, v in cases.items()},
                  "what_norfolks_newest_homes_rent_for": {"median_gross_rent_a_year_built_2020_or_later": new_median,
                                                          "median_gross_rent_a_year_all": RENT_MEDIAN_ALL * 12,
                                                          "renting_households_in_them": RENTERS_IN_HOMES_BUILT_2020_ON,
                                                          "median_to_median_with_the_cars_gone": new_median - (RENT_MEDIAN_ALL * 12 + cars)},
                  "the_tax_inside_the_running_costs": {"on_a_new_home": home * RATE,
                                                       "on_an_existing_rental_home": load("flows_five.json")["yields"]["rental_value_per_unit"] * RATE},
                  "utilities_a_year_on_medians": UTILITIES_A_YEAR,
                  "the_state_housing_agencys_floor": {"operating": VH_OPERATING_FLOOR, "reserves": VH_RESERVES, "vacancy": VH_VACANCY,
                                                      "coverage": VH_COVERAGE},
                  "what_each_thing_is_worth_to_the_household_a_year": levers,
                  "what_no_tax_on_the_buildings_costs_the_city_a_year": M["a_home"]["tax_a_year_on_the_building"] * homes}
        out[s] = {"the_citys_year": year, "capital": capital, "the_renter": renter}
    json.dump(out, open(os.path.join(OUT, "infill_norfolk_books.json"), "w"), indent=1)

    Mn = lambda v: f"${v / 1e6:,.1f}M"
    for s in SERVICES:
        y, c, r = out[s]["the_citys_year"], out[s]["capital"], out[s]["the_renter"]
        t = y["tax"]
        print(f"\n== {s}")
        print(f"   tax: new buildings {Mn(t['on_the_new_buildings'])}; homes left pay {Mn(t['on_the_homes_left_today'])} today "
              f"({t['homes_left_share_of_the_citys_taxable_value']:.0%} of the roll; land {Mn(t['of_it_on_their_land'])}); net "
              f"{Mn(t['net_if_the_homes_left_are_worth_nothing'])} to {Mn(t['net_if_their_land_keeps_its_value'])}")
        print(f"   cars: {y['cars']['share_of_norfolks_cars']:.0%} of cars gone if one each; car tax at most {Mn(y['cars']['car_tax_at_most'])}")
        a, q = y["streets"]["on_every_block_left"], y["streets"]["on_blocks_left_with_fewer_than_ten_jobs"]
        print(f"   streets: {a['local_lane_miles']:.0f} local lane-miles on blocks left ({a['share_of_local_lane_miles']:.0%}), {q['local_lane_miles']:.0f} quiet; "
              f"state pays {Mn(a['the_states_payment_for_them'])} / {Mn(q['the_states_payment_for_them'])}; asphalt's life "
              f"{Mn(a['resurfacing_the_asphalts_life_would_take_a_year'][0])}-{Mn(a['resurfacing_the_asphalts_life_would_take_a_year'][1])} / "
              f"{Mn(q['resurfacing_the_asphalts_life_would_take_a_year'][0])}-{Mn(q['resurfacing_the_asphalts_life_would_take_a_year'][1])}; "
              f"jobs staying {y['streets']['jobs_that_stay_on_blocks_left']:,.0f} ({y['streets']['share_of_norfolks_jobs']:.0%}); sewer "
              f"{y['streets']['city_sewer_miles_on_blocks_left']:.0f} mi ({y['streets']['share_of_city_sewer']:.0%})")
        print(f"   fire: sites for today's reach {y['fire']['sites_for_todays_reach']}; ceiling {Mn(y['fire']['ceiling_if_spending_followed_sites'])}")
        print(f"   buses: city pays {Mn(y['buses']['norfolk_pays_hrt_for_regular_bus_service'])} of {Mn(y['buses']['running_cost_of_the_bus_hours_in_norfolk_today'])} "
              f"({y['buses']['the_citys_share_of_it']:.0%}); added {Mn(y['buses']['added_for_every_15_minutes'])}, at today's share {Mn(y['buses']['the_citys_part_at_todays_share'])}")
        print(f"   the general fund's year: {Mn(y['the_general_funds_year_low_and_high'][0])} to {Mn(y['the_general_funds_year_low_and_high'][1])}")
        print(f"   hard ground on blocks left, acres:", {k: round(v, 3 if v < 1 else 0) for k, v in y["hard_ground_on_blocks_left_acres"].items()})
        print("   storm water:", {k: (round(v) if not isinstance(v, list) else [round(x) for x in v]) for k, v in y["storm_water"].items() if k != "share_of_the_fund_that_is_debt"})
        print(f"   capital: building ${c['the_building'] / 1e9:.2f}B = {c['times_the_five_year_general_capital_plan']:.0f} times the five-year general plan, "
              f"{c['times_the_citys_bonded_debt']:.1f}x bonded debt; building a year {Mn(c['building_a_year_at_the_pace'])} against {Mn(c['general_capital_plan_a_year_over_five'])}; "
              f"a tenth of the plan = ${c['a_tenth_of_the_general_capital_plan_a_home_built']:,.0f} a home, "
              f"worth", {k: round(v) for k, v in c["what_that_takes_off_a_households_year"].items()}, "a year")
        print(f"   renter today ${r['today_rent_and_cars']:,.0f}; renting households that move {r['renting_households_that_move']:,.0f}")
        for k, v in r["year_one_in_a_new_home_with_no_car"].items():
            print(f"      {k}: ${v['a_year']:,.0f} ({v['against_today']:+,.0f}; {Mn(v['across_every_renting_household_that_moves'])} across all)")
        print("      newest homes:", r["what_norfolks_newest_homes_rent_for"], "| tax inside:", {k: round(v) for k, v in r["the_tax_inside_the_running_costs"].items()})
        print("      levers:", json.dumps(r["what_each_thing_is_worth_to_the_household_a_year"]), "| no tax costs the city", Mn(r["what_no_tax_on_the_buildings_costs_the_city_a_year"]))


if __name__ == "__main__":
    main()
