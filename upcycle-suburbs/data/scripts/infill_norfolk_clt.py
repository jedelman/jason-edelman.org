"""Norfolk alone: renting or buying the same new home, held by a community land trust, with public money added a layer
at a time. The question (Jason, 12-12): "I wonder if we could tilt the rent vs buy equation for a car free Norfolk if
we use a blended public cap stack and infill CLT".

Reads the home and the household from infill_norfolk_money.json and the state housing agency's floor from
infill_norfolk_books.py. Everything is year one, in dollars of that year, for a renting household that gives up its
cars and moves into one of the new homes on the infill lots.

  the_correction   the books' "held in common" rows used a level payment in real terms, which rises with prices. A
                   lender wants year one's payment covered, and fixed-rate debt pays the same dollars every year, so
                   year one costs more. This is the books' row at fixed rates.
  rent             the same home rented: from a landlord at the yield Norfolk's rentals earn; held in common and
                   financed at the city's own borrowing cost, with and without the agency's cushions; with the debt
                   payments rising 2% a year alongside the agency's rent rule; with the ground for nothing.
  buy              the same home bought through a land trust: the trust keeps the ground and leases it; the household
                   buys the building with Virginia Housing's 3% down (1% its own, 2% a grant) on a 30-year fixed
                   mortgage at the market's rate or at the city's own borrowing cost; taxed at cost or at the
                   trust's formula price.
  soft_capital     a no-interest loan repaid at resale (the trust keeps it in the home): how much a home it takes
                   for the household to come out level with today, $1,000 ahead, $2,500 ahead, or at 30% of the
                   median renter's income, rented and bought.
  who_can          the share of Norfolk's renting households whose income covers each year-one cost at 30%.

Running costs are the same building whichever way it is held, at two levels: the agency's floor ($4,500 a home plus
$250 reserves, taken to include the tax on a home assessed at its cost) and what Norfolk's owners without a mortgage
pay today (ACS: tax, insurance, utilities and fees), with the tax put back at this home's value and the agency's
reserves added. Mortgage insurance and closing costs are left out, so the market's case reads low.

Run: python3 scripts/infill_norfolk_clt.py
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import infill_norfolk_books as B

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "..", "raw", "flows", "fred")
OUT = B.OUT

# ---- rates
def last(series):
    rows = [l.strip().split(",") for l in open(os.path.join(RAW, f"{series}.csv")) if l[:1].isdigit()]
    rows = [r for r in rows if r[1] not in (".", "")]
    return rows[-1][0], float(rows[-1][1]) / 100

CITY_RATE = 0.03794            # Norfolk ACFR FY2025: on October 15, 2025 "the City completed a two-prong sale of
                               # $256,110,000 in General Obligation Capital Improvement and Refunding Bonds at a true
                               # interest cost of 3.794 percent." Mixed maturities; used here as a 30-year rate.
GROWTH = 0.02                  # the agency's rule: "The pro forma rent increase is less than or equal to 2% per year"
REAL_RATE_BOOKS = None         # read from the money model

# ---- Virginia Housing, home loan options (virginiahousing.com)
DOWN = 0.03                    # conventional: "3% down payment or as low as 1% down with our Down Payment Assistance
OWN_DOWN = 0.01                # Grant (bond only)"; "Maximum 97% loan-to-value"
GRANT = 0.02                   # "The maximum grant is 2% - 2.5% of the purchase price, depending on the first mortgage"
MAX_DTI = 0.50                 # "Maximum 50% debt-to-income ratio"

# ---- ACS 2024 1-year, Norfolk city
OWNER_COSTS_NO_MORTGAGE_MONTH = 775     # B25088_E003: median selected monthly owner costs, without a mortgage
VALUE_NO_MORTGAGE = 279_600             # B25097_E003: median value, without a mortgage
OWNER_COSTS_MORTGAGE_MONTH = 2_012      # B25088_E002
# Homeward Norfolk (norfolk.gov/5222, read 12-12): "up to $40,000 in down payment and closing cost assistance to
# first-time homebuyers with household incomes between 80 and 120 percent area median income"; "Homebuyers with household
# incomes under 80 percent of area median income may be eligible for up to $60,000"; "Must have an annual household income
# of at least $25,000". Today it covers three neighbourhoods; we use only its sizes, as a deferred second repaid at resale.
HOMEWARD = (40_000, 60_000)
HOMEWARD_INCOME_FLOOR = 25_000
RENTER_MEDIAN_INCOME = 51_470           # B25119_E003
RENTER_BRACKETS = [                     # B25118_E015..E025: renting households by income
    (0, 5_000, 2_230), (5_000, 10_000, 1_378), (10_000, 15_000, 3_158), (15_000, 20_000, 2_559),
    (20_000, 25_000, 3_406), (25_000, 35_000, 4_143), (35_000, 50_000, 8_232), (50_000, 75_000, 12_233),
    (75_000, 100_000, 5_987), (100_000, 150_000, 7_335), (150_000, 250_000, 2_352)]
RENTERS = sum(n for _, _, n in RENTER_BRACKETS)


def pay(r, n=30):
    return B.pay(r, n)


def pay_rising(r, g, n=30):
    """First year's payment on a dollar repaid in n yearly payments that rise by g a year."""
    return (r - g) / (1 - ((1 + g) / (1 + r)) ** n)


def mortgage(loan, r, months=360):
    """Monthly 30-year fixed: the year's payments, year one's principal and principal paid by year ten."""
    i = r / 12
    m = loan * i / (1 - (1 + i) ** -months)
    bal = loan
    paid = {}
    for k in range(1, 121):
        bal -= m - bal * i
        if k in (12, 120):
            paid[k] = loan - bal
    return 12 * m, paid[12], paid[120]


def share_who_can(cost, at=0.30):
    need = cost / at
    n = 0.0
    for lo, hi, c in RENTER_BRACKETS:
        if need <= lo:
            n += c
        elif need < hi:
            n += c * (hi - need) / (hi - lo)
    return n / RENTERS


def main():
    M = B.load("infill_norfolk_money.json")
    books = B.load("infill_norfolk_books.json")
    d_mort, mkt = last("MORTGAGE30US")
    d_t30, t30 = last("DGS30")
    d_aaa, aaa = last("DAAA")
    util = B.UTILITIES_A_YEAR
    rate = B.RATE
    out = {"rates": {"market_30_year_fixed_mortgage": mkt, "as_of": d_mort, "the_citys_borrowing_cost": CITY_RATE,
                     "treasury_30_year": t30, "treasury_as_of": d_t30, "aaa_corporate": aaa, "aaa_as_of": d_aaa},
           "renters": {"median_income": RENTER_MEDIAN_INCOME, "thirty_percent_of_it": 0.3 * RENTER_MEDIAN_INCOME,
                       "households": RENTERS},
           "owners_today": {"median_costs_a_year_without_a_mortgage": 12 * OWNER_COSTS_NO_MORTGAGE_MONTH,
                            "median_costs_a_year_with_one": 12 * OWNER_COSTS_MORTGAGE_MONTH}}
    for s in ("todays_buses", "every_15_minutes"):
        m = M[s]
        h = m["the_same_home_held_in_common"]
        home = m["a_household_in_a_new_home"]["building_and_ground"]
        ground = m["the_ground"]["a_home"]
        building = home - ground
        today = h["what_a_renting_household_pays_today_for_rent_and_its_cars"]
        rent_today = m["a_household_in_a_new_home"]["average_rent_a_renter_pays_today"]
        movers = books[s]["the_renter"]["renting_households_that_move"]
        real = h["running_costs_as_the_new_homes_share"]["the public's rate"]["real_rate"]
        years = h["bond_years"]

        # running costs apart from utilities, at an assessed value, two levels
        base = {"the agency's floor": B.VH_OPERATING_FLOOR + B.VH_RESERVES - rate * home,
                "what Norfolk's owners pay today": 12 * OWNER_COSTS_NO_MORTGAGE_MONTH - util - rate * VALUE_NO_MORTGAGE
                                                   + B.VH_RESERVES}
        def running(level, assessed):
            return base[level] + rate * assessed

        def cushioned(ops, debt):
            return (ops + B.VH_COVERAGE * debt) / (1 - B.VH_VACANCY) + util

        # ---- the correction: the books' row, cushions on, at the same rate in real and fixed terms
        corr = {"real_level_payment_at_the_publics_real_rate": cushioned(running("the agency's floor", home), home * pay(real, years)),
                "fixed_at_the_citys_borrowing_cost": cushioned(running("the agency's floor", home), home * pay(CITY_RATE, years)),
                "fixed_at_the_treasurys_30_year": cushioned(running("the agency's floor", home), home * pay(t30, years)),
                "real_rate_used": real}
        corr = {k: ({"a_year": v, "against_today": v - today} if k != "real_rate_used" else v) for k, v in corr.items()}

        res = {"the_home": {"cost": home, "the_ground": ground, "the_building": building},
               "today": {"rent_and_cars": today, "rent_alone": rent_today,
                         "share_of_renters_whose_rent_alone_fits_30_percent": share_who_can(rent_today),
                         "share_whose_rent_and_cars_fit_30_percent": share_who_can(today)}, "renting_households_that_move": movers,
               "the_correction": corr, "levels": {}}
        for level in base:
            rows = {}
            # -------- rent
            ops = running(level, home)
            rows["rent: a landlord's return"] = {"a_year": h["at_the_yield_norfolks_rentals_earn"]["a_year"]}
            rows["rent: held in common, the city's cost, fixed payments"] = {
                "a_year": cushioned(ops, home * pay(CITY_RATE, years))}
            rows["rent: held in common, the city's cost, payments rising 2% a year"] = {
                "a_year": cushioned(ops, home * pay_rising(CITY_RATE, GROWTH, years))}
            rows["rent: held in common, Aaa bonds, payments rising 2% a year"] = {
                "a_year": cushioned(ops, home * pay_rising(aaa, GROWTH, years))}
            # -------- buy, through the trust
            fee = ground * pay(CITY_RATE, years)        # the trust's ground lease: the ground's cost at the city's rate
            def buy(r, price=building, trust=True, soft=0.0):
                p = price - soft
                loan = (1 - DOWN) * p
                pmt, p1, p10 = mortgage(loan, r)
                assessed = (p + ground) if trust else home     # the trust's formula price, if the assessor uses it
                yr = pmt + running(level, assessed) + (fee if trust else 0) + util
                return {"a_year": yr, "mortgage_payments": pmt, "equity_year_one": p1, "principal_by_year_ten": p10,
                        "down_payment_own": OWN_DOWN * p, "down_payment_grant": GRANT * p, "loan": loan,
                        "net_of_equity_year_one": yr - p1}
            rows["buy: the whole home, no trust, the market's rate"] = buy(mkt, price=home, trust=False)
            rows["buy: through the trust, the market's rate"] = buy(mkt)
            rows["buy: through the trust, Aaa bonds"] = buy(aaa)
            rows["buy: through the trust, the city's cost"] = buy(CITY_RATE)
            for hw in HOMEWARD:
                rows[f"buy: through the trust, the market's rate, a ${hw:,} deferred second"] = buy(mkt, soft=hw)
            for k, v in rows.items():
                v.setdefault("equity_year_one", 0.0)
                v["against_today"] = v["a_year"] - today
                v["share_of_renters_who_can_at_30_percent"] = share_who_can(v["a_year"])
                v["share_of_renters_who_can_at_50_percent"] = share_who_can(v["a_year"], 0.5)

            # -------- the first-mortgage rate at which buying through the trust comes out level with today
            def breakeven(target):
                lo, hi = 0.0, 0.15
                for _ in range(60):
                    mid = (lo + hi) / 2
                    lo, hi = (mid, hi) if buy(mid)["a_year"] < target else (lo, mid)
                return lo
            rates_level = {"level with today": breakeven(today), "$2,500 ahead": breakeven(today - 2_500)}

            # -------- soft capital: a no-interest loan repaid at resale, per home, to reach each target
            targets = {"level with today": today, "$1,000 ahead": today - 1_000, "$2,500 ahead": today - 2_500,
                       "30% of the median renter's income": 0.3 * RENTER_MEDIAN_INCOME}
            rent_cash0 = rows["rent: held in common, the city's cost, payments rising 2% a year"]["a_year"]
            rent_slope = B.VH_COVERAGE * pay_rising(CITY_RATE, GROWTH, years) / (1 - B.VH_VACANCY)
            buy_cash0 = rows["buy: through the trust, the city's cost"]["a_year"]
            buy_slope = (buy_cash0 - buy(CITY_RATE, soft=10_000)["a_year"]) / 10_000
            buy_mkt0 = rows["buy: through the trust, the market's rate"]["a_year"]
            buy_mkt_slope = (buy_mkt0 - buy(mkt, soft=10_000)["a_year"]) / 10_000
            soft = {}
            for t, v in targets.items():
                r_ = max(0.0, (rent_cash0 - v) / rent_slope)
                b_ = max(0.0, (buy_cash0 - v) / buy_slope)
                bm = max(0.0, (buy_mkt0 - v) / buy_mkt_slope)
                soft[t] = {"target_a_year": v,
                           "rented_a_home": min(r_, building), "bought_a_home": min(b_, building),
                           "bought_at_the_markets_rate_a_home": min(bm, building),
                           "rented_every_mover": min(r_, building) * movers,
                           "bought_every_mover": min(b_, building) * movers,
                           "bought_at_the_markets_rate_every_mover": min(bm, building) * movers}
            res["levels"][level] = {"rows": rows, "soft_capital": soft,
                                    "running_costs_but_utilities_at_cost": running(level, home),
                                    "first_mortgage_rate_for_buying_through_the_trust": rates_level}
        res["the_trusts_ground_lease_a_year"] = ground * pay(CITY_RATE, years)
        res["homeward_sized_seconds"] = {f"${hw:,}": {"every_mover": hw * movers,
                                                       "against_the_five_year_general_capital_plan": hw * movers / B.CIP_FIVE_YEARS["General Fund"]}
                                          for hw in HOMEWARD}
        res["renters_at_or_above_homewards_income_floor"] = share_who_can(0.3 * HOMEWARD_INCOME_FLOOR)
        res["upfront_own_cash_to_buy_the_building"] = OWN_DOWN * building
        res["the_grant"] = GRANT * building
        res["against_the_citys_capital"] = {
            "five_year_general_capital_plan": B.CIP_FIVE_YEARS["General Fund"],
            "every_fund_five_years": sum(B.CIP_FIVE_YEARS.values()),
            "bonded_debt_end_fy2026": B.BONDED_DEBT_END_FY2026,
            "first_mortgages_if_every_mover_bought": (1 - DOWN) * building * movers,
            # Constitution of Virginia, Art. VII, Sec. 10(a): no city shall issue bonds which "shall at any time exceed
            # ten per centum of the assessed valuation of the real estate in the city or town subject to taxation"
            "the_constitutions_debt_limit_on_the_roll_we_read": 0.10 * B.load("infill_norfolk_city.json")["norfolk"]["all_taxable"]}
        out[s] = res
    json.dump(out, open(os.path.join(OUT, "infill_norfolk_clt.json"), "w"), indent=1)

    for s in ("todays_buses", "every_15_minutes"):
        r = out[s]
        print("   today, renters who fit 30%: rent alone", round(r["today"]["share_of_renters_whose_rent_alone_fits_30_percent"], 3),
              "rent and cars", round(r["today"]["share_whose_rent_and_cars_fit_30_percent"], 3))
        print(f"== {s}: home ${r['the_home']['cost']:,.0f} (ground ${r['the_home']['the_ground']:,.0f}); today "
              f"${r['today']['rent_and_cars']:,.0f}; movers {r['renting_households_that_move']:,.0f}")
        for k, v in r["the_correction"].items():
            if isinstance(v, dict):
                print(f"   correction {k}: ${v['a_year']:,.0f} ({v['against_today']:+,.0f})")
        for level, L in r["levels"].items():
            print(f"  -- {level} (running costs but utilities at cost ${L['running_costs_but_utilities_at_cost']:,.0f})")
            for k, v in L["rows"].items():
                eq = v.get("equity_year_one", 0)
                print(f"   {k:62s} ${v['a_year']:>8,.0f} {v['against_today']:+8,.0f}  equity {eq:6,.0f}"
                      f" (10y {v.get('principal_by_year_ten', 0):7,.0f})  can at 30%: "
                      f"{100 * v['share_of_renters_who_can_at_30_percent']:4.1f}%  at 50%: "
                      f"{100 * v['share_of_renters_who_can_at_50_percent']:4.1f}%")
            print("   first-mortgage rate for buying through the trust:",
                  {k: round(100 * v, 2) for k, v in L["first_mortgage_rate_for_buying_through_the_trust"].items()})
            for t, v in L["soft_capital"].items():
                print(f"   soft capital for {t:36s} rented ${v['rented_a_home']:>8,.0f}  bought ${v['bought_a_home']:>8,.0f}"
                      f"  bought at market ${v['bought_at_the_markets_rate_a_home']:>8,.0f}  | all movers: rented "
                      f"${v['rented_every_mover'] / 1e9:.2f}B bought ${v['bought_every_mover'] / 1e9:.2f}B")
    print("rates", out["rates"])


if __name__ == "__main__":
    main()
