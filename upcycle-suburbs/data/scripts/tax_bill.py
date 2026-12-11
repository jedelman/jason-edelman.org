"""Where a dollar of Norfolk's own money goes, FY2026: streets against schools, police, fire and libraries.

Every figure is typed in from Norfolk's FY2026 adopted budget, with its source beside it, because the budget is a
PDF and not a dataset. "Own money" is the General Fund less what the state and federal governments send and less
carryforwards and transfers in: what Norfolk raises itself (taxes, fees, fines, charges). Each function's cost to
that money is its appropriation less the state and federal aid earmarked for it.

    python3 data/scripts/tax_bill.py

Sources (FY2026 Adopted Budget, City of Norfolk):
  ORD  Ordinances section: Ordinance 49,966 (operating appropriations, pp. 623-624) and 49,965 (CIP, pp. 665-667)
  REV  General Fund Revenue Summary
  DEPT Department budgets: Public Works pp. 346-349, Transportation pp. 354-357, Central Appropriations p. 369,
       Debt Service pp. 378-380
"""
import json
import os

OUT = os.path.join(os.path.dirname(__file__), "../output")
M = 1e6

GF_TOTAL = 1_199_252_773          # ORD: total General Fund appropriations
COMMONWEALTH = 424_895_543        # REV: Revenue from the Commonwealth
FEDERAL = 8_842_403               # REV: Total Federal Aid
OTHER_SOURCES = 38_621_554        # REV: carryforward, utility returns, transfers in, school reversion
REAL_PROPERTY = 345_124_979       # REV: Subtotal - Real Property Taxes

# Appropriations (ORD)
SCHOOLS = 450_353_600
POLICE = 96_359_710
FIRE = 68_554_899
LIBRARIES = 11_987_303
PUBLIC_WORKS = 22_354_699         # DEPT: all six General Fund programs are street work (repairs, engineering,
TRANSPORTATION = 13_294_806       #   right of way, survey); Transportation is street lighting, signals, markings
DEBT_GO = 91_244_628              # DEPT: G.O. debt principal and interest (pays for past capital projects)
DEBT_OTHER = 13_074_397 + 1_568_495 + 500_000  # DEPT: pension bonds, equipment, issuance (not street capital)
CIP_CASH = 12_190_087             # DEPT: transfer to the CIP from Central Appropriations

# Earmarked aid (REV)
STATE_SCHOOL = 221_839_853 + 42_160_135    # State School Funds + State Sales and Use Tax for Schools
FED_SCHOOL = 5_391_784
SCHOOL_REVERSION = 6_462_467               # NPS money returned and re-appropriated (counted in OTHER_SOURCES)
HB599 = 14_886_302                         # Law Enforcement (HB 599): state aid to cities with police departments
STREET_AID = 34_564_537                    # Street and Maintenance: VDOT pays per moving lane-mile
LIBRARY_AID = 295_942

# FY2026 general capital projects (ORD 49,965, section A), by what they build. Street items: Westminster Ave,
# St. Paul's road infrastructure, transportation infrastructure citywide, Military Hwy bridge, Tidewater/Marvin
# signals, bridges, signals and intersections, Princess Anne Road lanes, Complete Streets, neighborhood streets.
CIP_GENERAL = 143_542_413
CIP_STREETS = (4_000_000 + 3_650_000 + 3_000_000 + 1_500_000 + 1_200_000 + 1_150_000 + 1_000_000 + 750_000
               + 750_000 + 550_000)
# School items: Maury High School, major school maintenance, school buses, Crossroads School playground.
CIP_SCHOOLS = 11_500_000 + 3_951_457 + 1_000_000 + 250_000


def main():
    own = GF_TOTAL - COMMONWEALTH - FEDERAL - OTHER_SOURCES
    capital = DEBT_GO + CIP_CASH
    # One year's capital plan stands in for the mix of projects the outstanding bonds paid for. That's a proxy:
    # the debt paid this year was borrowed over twenty years of plans.
    street_cap = capital * CIP_STREETS / CIP_GENERAL
    school_cap = capital * CIP_SCHOOLS / CIP_GENERAL
    rows = {
        "Schools (operating)": SCHOOLS - STATE_SCHOOL - FED_SCHOOL - SCHOOL_REVERSION,
        "Schools (capital, est.)": school_cap,
        "Police": POLICE - HB599,
        "Fire-Rescue": FIRE,
        "Libraries": LIBRARIES - LIBRARY_AID,
        "Streets (operating)": PUBLIC_WORKS + TRANSPORTATION - STREET_AID,
        "Streets (capital, est.)": street_cap,
        "Pension bonds, equipment": DEBT_OTHER,
    }
    rows["Everything else"] = own - sum(rows.values())
    out = {
        "own_money": own,
        "real_property_tax": REAL_PROPERTY,
        "street_operating_gross": PUBLIC_WORKS + TRANSPORTATION,
        "street_aid": STREET_AID,
        "street_aid_share_of_operating": STREET_AID / (PUBLIC_WORKS + TRANSPORTATION),
        "street_share_of_cip": CIP_STREETS / CIP_GENERAL,
        "school_share_of_cip": CIP_SCHOOLS / CIP_GENERAL,
        "functions": [{"name": k, "dollars": round(v), "per_dollar": v / own} for k, v in rows.items()],
    }
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, "norfolk_tax_bill.json"), "w") as f:
        json.dump(out, f, indent=1)
    print(f"Norfolk's own money, FY2026: ${own / M:,.1f}M (real property tax ${REAL_PROPERTY / M:,.1f}M of it)")
    print(f"Street operating ${(PUBLIC_WORKS + TRANSPORTATION) / M:.2f}M; state street aid ${STREET_AID / M:.2f}M "
          f"({STREET_AID / (PUBLIC_WORKS + TRANSPORTATION):.0%})")
    print(f"Streets are {CIP_STREETS / CIP_GENERAL:.1%} of FY2026 general capital; schools {CIP_SCHOOLS / CIP_GENERAL:.1%}")
    for k, v in rows.items():
        print(f"  {k:28s} ${v / M:7.1f}M  {v / own * 100:5.1f}¢ of each own dollar")


if __name__ == "__main__":
    main()
