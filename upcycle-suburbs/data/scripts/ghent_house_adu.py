"""A house and its accessory home on trust ground in Ghent: a VA loan for the owner who lives in the house, a renter in
the accessory home, set against Ghent's rents.

Jason, 12-14, after the cottage courts: "Wow yes." to pricing a house-plus-ADU on trust land, with a VA loan and a
renter in the ADU, against Ghent's median rent.

The pair:
  house       the model's home, 1,076 sq ft (2.5 people at 40 m2)
  accessory   Norfolk's limit: "800 square feet or 50% of the primary residence, whichever is smaller" (Development
              Notice, October 2025), so 538 sq ft. Owner on site, one to a lot, not sold apart from the house.
  building    ICC Building Valuation Data, August 2025, R-3 (one- and two-family), Type V-B: $170.80 a sq ft, hard
              cost (the table leaves out land). The five-floor home is the model's $240,000 (R-2, III-A, on 85%
              usable floor).
  ground      the land under one of Ghent's houses at market: the roll's land on its 921 houses and townhomes, times
              the sales-to-assessed ratio (ghent_trust.json). The trust keeps it and charges a ground rent; two ways
              to set it: the public's real rate on the land, rising with prices (as ghent_va.json's trust building),
              or the land repaid over 30 years at the city's borrowing cost (as infill_norfolk_clt.py).
              Once ghent_aerial.py's GEOM=house_adu has run, the same pair is priced again on the lots that drawing
              builds on, at their own assessed land a square metre under one house lot ("on_the_lots").
  running     Virginia Housing's floor for a tax-credit home ($4,500 a year with the tax, plus $250 reserves) and
              utilities ($2,052 a year), per home (infill_norfolk_books.py), so the cost compares with gross rent.
  money       a VA loan on the building, first use, no down payment, 2.15% fee, 6.67% (ghent_va.json); or the
              trust building it at the city's borrowing cost (3.794%), both 30 years fixed.
Costs are shared by floor area (house two thirds, accessory home one third). Compared with Ghent's median gross rent
($1,455), Norfolk's studio or one-bedroom let in the last year ($1,332), and a Ghent house bought with a VA loan.

Run: python3 scripts/ghent_house_adu.py (after ghent_trust.py, ghent_rent.py, ghent_va.py)
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import infill_norfolk_books as B
OUT = os.path.join(HERE, "..", "output")

HOUSE_SF, ADU_SF = 1076.0, 1076.0 / 2          # Norfolk: the smaller of 800 sq ft or half the house
R3_VB = 170.80                                  # ICC BVD, August 2025, R-3, V-B ($ a sq ft)
FIVE_FLOOR_BUILDING = 240000.0                  # infill_norfolk_money.json, a_home.building
FIVE_FLOOR_SF = 1076.0
CITY_RATE = 0.03794                             # Norfolk ACFR FY2025, true interest cost of its October 2025 bonds
STUDIO_RENT = 1332.0                            # README: Norfolk's median gross rent, studio or one-bedroom let in the last 12 months
YEARS = 30


def pay(P, r, n=YEARS):
    i = r / 12
    return P * i / (1 - (1 + i) ** (-12 * n))


def main():
    T = json.load(open(os.path.join(OUT, "ghent_trust.json")))
    V = json.load(open(os.path.join(OUT, "ghent_va.json")))
    R = json.load(open(os.path.join(OUT, "ghent_rent.json")))
    h = T["stock"]["houses_and_townhomes"]
    land = h["assessed_land"] / h["accounts"] * h["sale_to_assessed_median"]
    rent = R["ghent_today"]["median_gross_rent_a_month"]
    cars = R["ghent_today"]["of_it_cars"] / 12
    va, fee = V["rates"]["VA_nominal_today"], 0.0215
    real = V["rates"]["trust_real: the public's rate"]
    building = (HOUSE_SF + ADU_SF) * R3_VB
    running = 2 * (B.VH_OPERATING_FLOOR + B.VH_RESERVES + B.UTILITIES_A_YEAR) / 12
    ground = {"the public's real rate, rising with prices": land * real / 12,
              "repaid over 30 years at the city's rate": pay(land, CITY_RATE)}
    money = {"VA loan, first use, no money down": pay(building * (1 + fee), va),
             "the trust builds at the city's rate": pay(building, CITY_RATE)}
    share = {"house": HOUSE_SF / (HOUSE_SF + ADU_SF), "accessory home": ADU_SF / (HOUSE_SF + ADU_SF)}
    rows = {}
    for mk, m in money.items():
        for gk, g in ground.items():
            tot = m + g + running
            interest = building * (1 + fee) * va / 12 if mk.startswith("VA") else building * CITY_RATE / 12
            rows[f"{mk}; ground rent at {gk}"] = {
                "the_pair_a_month": tot, "a_home_on_average": tot / 2,
                "house_a_month": tot * share["house"], "accessory_home_a_month": tot * share["accessory home"],
                "principal_in_year_one_a_month": m - interest,
                "accessory_home_against_ghents_median_rent": tot * share["accessory home"] - rent,
                "accessory_home_against_norfolks_studio_or_one_bedroom": tot * share["accessory home"] - STUDIO_RENT,
                "owner_pays_if_the_accessory_home_lets_at_cost": tot * share["house"],
                "owner_pays_if_it_lets_at_norfolks_studio_rent": tot - STUDIO_RENT}
    # a Ghent house bought outright with a VA loan, for the owner's comparison
    house_price = h["median_market_value_a_unit"]
    # the floor counts the tax on a home assessed at its cost (the model's $240,000): take that out, tax the house at its price
    upkeep = B.VH_OPERATING_FLOOR + B.VH_RESERVES - B.RATE * FIVE_FLOOR_BUILDING
    va_house = pay(house_price * (1 + fee), va) + (upkeep + B.RATE * house_price + B.UTILITIES_A_YEAR) / 12
    res = {"what": __doc__.split("\n")[0],
           "the_pair": {"house_sq_ft": HOUSE_SF, "accessory_sq_ft": ADU_SF, "building": building, "building_a_sq_ft": R3_VB,
                        "ground_at_market": land, "running_a_month_both_homes": running},
           "five_floors_for_comparison": {"building_a_home": FIVE_FLOOR_BUILDING, "a_finished_sq_ft": FIVE_FLOOR_BUILDING / FIVE_FLOOR_SF,
                                          "the_pair_a_finished_sq_ft": R3_VB},
           "rates": {"VA": va, "VA_fee": fee, "the_city": CITY_RATE, "the_public_real": real},
           "ghent": {"median_gross_rent": rent, "renters_cars_a_month": cars, "norfolk_studio_or_one_bedroom": STUDIO_RENT,
                     "median_house_at_market": house_price},
           "a_ghent_house_bought_with_a_va_loan_a_month": va_house, "rows": rows}
    # the same pair on the lots ghent_aerial.py's other geometry builds on: their own assessed land a square metre (the
    # parking lots of shops, offices and the medical campus), times the same sales ratio, under one house lot
    A = os.path.join(OUT, "ghent_aerial_house_adu.json")
    if os.path.exists(A):
        G = json.load(open(A)); lots = G["lots"]; hp = G["house_and_accessory_home_pairs"]
        land_lots = lots["assessed_land_under_them"] / lots["counted_by_the_infill_model_m2"] * hp["lot_m2"] * h["sale_to_assessed_median"]
        ground_l = {"the public's real rate, rising with prices": land_lots * real / 12,
                    "repaid over 30 years at the city's rate": pay(land_lots, CITY_RATE)}
        res["on_the_lots"] = {"ground_a_pair": land_lots, "rows": {}}
        for mk, m in money.items():
            for gk, g in ground_l.items():
                a = (m + g + running) * share["accessory home"]
                res["on_the_lots"]["rows"][f"{mk}; ground rent at {gk}"] = {
                    "the_pair_a_month": m + g + running, "accessory_home_a_month": a,
                    "accessory_home_against_ghents_median_rent": a - rent,
                    "accessory_home_against_norfolks_studio_or_one_bedroom": a - STUDIO_RENT,
                    "owner_pays_if_it_lets_at_norfolks_studio_rent": m + g + running - STUDIO_RENT}
    json.dump(res, open(os.path.join(OUT, "ghent_house_adu.json"), "w"), indent=1)
    print(f"building ${building:,.0f} ({R3_VB}/sf) vs five floors ${FIVE_FLOOR_BUILDING/FIVE_FLOOR_SF:,.0f}/finished sf; ground ${land:,.0f}; running ${running:,.0f}/mo")
    for k, r in rows.items():
        print(f"{k}\n   pair ${r['the_pair_a_month']:,.0f}; avg ${r['a_home_on_average']:,.0f}; house ${r['house_a_month']:,.0f}; ADU ${r['accessory_home_a_month']:,.0f} "
              f"(vs Ghent {r['accessory_home_against_ghents_median_rent']:+,.0f}, vs studio {r['accessory_home_against_norfolks_studio_or_one_bedroom']:+,.0f}); "
              f"owner if ADU at studio ${r['owner_pays_if_it_lets_at_norfolks_studio_rent']:,.0f}; principal ${r['principal_in_year_one_a_month']:,.0f}")
    print(f"Ghent median house ${house_price:,.0f} with VA: ${va_house:,.0f}/mo; Ghent rent ${rent:,.0f}; renters' cars ${cars:,.0f}/mo")


if __name__ == "__main__":
    main()
