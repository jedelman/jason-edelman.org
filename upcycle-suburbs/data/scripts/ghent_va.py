"""VA money in Norfolk's housing market, and a VA buyer of a small Ghent building against the housing trust.

Jason, 12-14: "VA money at 0% down, prime rate, sometimes subprime. There's so much military debt swimming around in
here it really messes with the market".

  the loans     every home loan reported under the Home Mortgage Disclosure Act for Norfolk in 2023 and 2024 (the
                CFPB's data browser, raw/hmda/norfolk_*.csv): home purchases, first liens, originated. Shares by loan
                type for Norfolk, for Ghent's census tracts (36, 37, 40.01, 40.02 and 49; 36 and 49 are only partly in
                Ghent), and, for all originated loans, for the metro (47260), Virginia and the nation (the browser's
                aggregation counts, raw/hmda/agg_*.json). Terms are for 30-year fixed loans on one-home properties
                the buyer will live in.
  the rate      a VA loan today is the Freddie Mac survey rate over the money model's window less the gap between
                the VA median in the loan records and the survey's average in the same year. Real rates subtract the
                money model's expected inflation (the 30-year Treasury less the 30-year TIPS over the same window).
  the building  a Ghent building of 2 homes at the market price a home for buildings of 2 to 4 homes (their market value over their homes,
                ghent_trust.py). The VA buyer lives in one home and rents the other; borrows the price and the
                first-use funding fee (2.15%, financed); pays running costs at the money model's 40% of Ghent's
                median rent on both homes. A fixed-rate mortgage's payment is level in dollars, so it falls in real
                terms; it is shown in year one and as the level real payment with the same present value.
"""
import collections, csv, json, os, statistics, sys

import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.dirname(HERE)
RAW, OUT = os.path.join(DATA, "raw"), os.path.join(DATA, "output")
sys.path.insert(0, HERE)
import infill_norfolk_books as IB  # noqa: E402

YEARS = (2023, 2024)
GHENT_TRACTS = {"51710003600", "51710003700", "51710004001", "51710004002", "51710004900"}
TYPE = {"1": "conventional", "2": "FHA", "3": "VA", "4": "USDA"}
FUNDING_FEE = {"first use, under 5% down": 0.0215, "after first use, under 5% down": 0.033}   # va.gov
RUNNING_SHARE = 0.40
HOMES = 2


def num(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return None


def fred(s):
    d = pd.read_csv(os.path.join(RAW, "flows", "fred", f"{s}.csv"))
    d.columns = ["date", "v"]
    d["date"] = pd.to_datetime(d.date)
    d["v"] = pd.to_numeric(d.v, errors="coerce")
    return d.dropna().set_index("date").v


def shares(rows):
    c = collections.Counter(TYPE[r["loan_type"]] for r in rows)
    n = sum(c.values())
    return {"loans": n, **{k: {"loans": v, "share": v / n} for k, v in c.most_common()}}


def terms(rows):
    out = {}
    for t in ("conventional", "VA", "FHA"):
        s = [r for r in rows if TYPE[r["loan_type"]] == t]
        if not s:
            continue
        g = lambda k: [num(r[k]) for r in s if num(r[k]) is not None]  # noqa: E731
        ltv, ir, rs, pv, inc = g("loan_to_value_ratio"), g("interest_rate"), g("rate_spread"), g("property_value"), g("income")
        pvg = [num(r["property_value"]) for r in s if num(r["property_value"]) and r["census_tract"] in GHENT_TRACTS]
        out[t] = {"loans": len(s), "loan_to_value_median": statistics.median(ltv),
                  "share_95_percent_or_more_of_value": sum(v >= 95 for v in ltv) / len(ltv),
                  "rate_median": statistics.median(ir), "rate_spread_median": statistics.median(rs),
                  "share_higher_priced": sum(v >= 1.5 for v in rs) / len(rs),
                  "debt_to_income_50_percent_or_more": sum(r["debt_to_income_ratio"] in ("50%-60%", ">60%") for r in s) / len(s),
                  "income_median_thousands": statistics.median(inc), "property_value_median": statistics.median(pv),
                  "property_value_median_ghent_tracts": statistics.median(pvg) if pvg else None, "ghent_tract_loans": len(pvg)}
    return out


def main():
    loans = {}
    for y in YEARS:
        R = list(csv.DictReader(open(os.path.join(RAW, "hmda", f"norfolk_{y}.csv"), newline="")))
        orig = [r for r in R if r["action_taken"] == "1"]
        buy = [r for r in orig if r["loan_purpose"] == "1" and r["lien_status"] == "1"]
        fixed = [r for r in buy if r["loan_term"] == "360" and r["intro_rate_period"] in ("NA", "", "Exempt")
                 and r["occupancy_type"] == "1" and r["total_units"] == "1"]
        small = [r for r in buy if r["total_units"] in ("2", "3", "4")]
        inv = [r for r in buy if r["occupancy_type"] == "3"]
        inv_fixed = [num(r["interest_rate"]) for r in inv if r["loan_term"] == "360" and num(r["interest_rate"])
                     and r["intro_rate_period"] in ("NA", "", "Exempt")]
        region = {}
        for g in ("msa47260", "virginia", "nation"):
            a = json.load(open(os.path.join(RAW, "hmda", f"agg_{g}_{y}.json")))["aggregations"]
            c = {TYPE[x["loan_types"]]: x["count"] for x in a}
            region[g] = {"loans": sum(c.values()), "VA_share": c["VA"] / sum(c.values())}
        region["norfolk"] = {"loans": len(orig), "VA_share": sum(r["loan_type"] == "3" for r in orig) / len(orig)}
        loans[str(y)] = {
            "home_purchases": {"norfolk": shares(buy), "ghent_tracts": shares([r for r in buy if r["census_tract"] in GHENT_TRACTS])},
            "all_originated_loans_VA_share": region,
            "terms_30_year_fixed_one_home_owner_occupied": terms(fixed),
            "buildings_of_2_to_4_homes_bought": {
                "norfolk": {"loans": len(small), "by_type_and_occupancy": {f"{TYPE[k[0]]}, {'lives there' if k[1] == '1' else 'investor' if k[1] == '3' else 'second home'}": v
                                                                             for k, v in collections.Counter((r["loan_type"], r["occupancy_type"]) for r in small).most_common()}},
                "ghent_tracts": len([r for r in small if r["census_tract"] in GHENT_TRACTS])},
            "investor_purchases": {"loans": len(inv), "by_type": dict(collections.Counter(TYPE[r["loan_type"]] for r in inv)),
                                   "share_of_conventional_purchases": sum(r["loan_type"] == "1" for r in inv) / sum(r["loan_type"] == "1" for r in buy),
                                   "rate_median_30_year_fixed": statistics.median(inv_fixed)}}

    # ---- rates today
    tips, t30, mort = fred("DFII30"), fred("DGS30"), fred("MORTGAGE30US")
    win = tips.index[-60:]
    expected = float((t30.reindex(win) - tips.reindex(win)).mean()) / 100
    survey_now = float(mort[(mort.index >= win[0]) & (mort.index <= win[-1])].mean()) / 100
    gap = {y: loans[str(y)]["terms_30_year_fixed_one_home_owner_occupied"]["VA"]["rate_median"] / 100 - float(mort[str(y)].mean()) / 100 for y in YEARS}
    inv_gap = {y: loans[str(y)]["investor_purchases"]["rate_median_30_year_fixed"] / 100 - float(mort[str(y)].mean()) / 100 for y in YEARS}
    va_now = survey_now + statistics.mean(gap.values())
    inv_now = survey_now + statistics.mean(inv_gap.values())
    real = lambda i: (1 + i) / (1 + expected) - 1  # noqa: E731
    M = json.load(open(os.path.join(OUT, "infill_norfolk_money.json")))
    h = M["todays_buses"]["the_same_home_held_in_common"]["running_costs_as_the_new_homes_share"]
    trust_rates = {k: v["real_rate"] for k, v in h.items() if isinstance(v, dict)}
    rates = {"window": [str(win[0].date()), str(win[-1].date())], "expected_inflation": expected,
             "freddie_mac_survey_nominal": survey_now, "VA_against_the_survey_by_year": gap,
             "VA_nominal_today": va_now, "VA_real_today": real(va_now),
             "investor_conventional_nominal_today": inv_now, "investor_conventional_real_today": real(inv_now),
             **{f"trust_real: {k}": v for k, v in trust_rates.items()}}

    # ---- a building of two homes in Ghent
    T = json.load(open(os.path.join(OUT, "ghent_trust.json")))
    R = json.load(open(os.path.join(OUT, "ghent_rent.json")))
    rent_m = R["ghent_today"]["median_gross_rent_a_month"]
    price_home = T["stock"]["two_to_four"]["market_value"] / T["stock"]["two_to_four"]["homes"]
    price = price_home * HOMES
    running = RUNNING_SHARE * rent_m * 12
    nominal_pay = lambda i, n=30: i / (1 - (1 + i) ** -n)  # noqa: E731
    def per_home(debt_a_year):
        return (debt_a_year / HOMES + running) / 12
    case = {"homes": HOMES, "price": price, "price_a_home": price_home, "running_costs_a_home_a_month": running / 12,
            "ghent_median_rent_a_month": rent_m}
    for fee_name, fee in FUNDING_FEE.items():
        loan = price * (1 + fee)
        case[f"VA, {fee_name}"] = {
            "loan": loan, "cash_down": 0.0,
            "a_home_a_month_year_one": per_home(loan * nominal_pay(va_now)),
            "a_home_a_month_year_ten_in_todays_dollars": per_home(loan * nominal_pay(va_now) / (1 + expected) ** 9),
            "a_home_a_month_level_in_real_terms": per_home(loan * IB.pay(real(va_now), 30))}
    for k, r in trust_rates.items():
        case[f"trust at {k}"] = {"a_home_a_month": per_home(price * IB.pay(r, 30))}
    down = 0.25
    case["conventional investor, 25% down"] = {
        "loan": price * (1 - down), "cash_down": price * down,
        "a_home_a_month_year_one_debt_only": per_home(price * (1 - down) * nominal_pay(inv_now)),
        "the_down_payment_a_month_at_the_markets_net_yield": price * down * T["trust"]["the buildings of two or more homes"]["net_yield_on_market_price"] / HOMES / 12}

    res = {"what": __doc__.strip().splitlines()[0], "loans": loans, "rates": rates, "a_building_of_two_homes_in_ghent": case,
           "rules_read_at_va_gov": {
               "occupancy": "You will live in the home you're buying with the loan",
               "units": "Buy a single-family home, up to 4 units",
               "down_payment": "No down payment as long as the sales price isn't higher than the home's appraised value",
               "mortgage_insurance": "No need for private mortgage insurance (PMI) or mortgage insurance premiums (MIP)",
               "funding_fee": FUNDING_FEE,
               "loan_limit": "You don't have a loan limit (as long as you can afford the loan amount and the property appraisal supports the purchase price of the home)"},
           "assume": {"running_cost_share": RUNNING_SHARE, "homes": HOMES, "ghent_tracts": sorted(GHENT_TRACTS)}}
    json.dump(res, open(os.path.join(OUT, "ghent_va.json"), "w"), indent=1)

    for y in YEARS:
        L = loans[str(y)]
        n, g = L["home_purchases"]["norfolk"], L["home_purchases"]["ghent_tracts"]
        print(y, f"purchases VA: Norfolk {n['VA']['share']:.0%} of {n['loans']}, Ghent tracts {g['VA']['share']:.0%} of {g['loans']};",
              "all loans VA:", {k: f"{v['VA_share']:.1%}" for k, v in L["all_originated_loans_VA_share"].items()})
        for t, v in L["terms_30_year_fixed_one_home_owner_occupied"].items():
            print(f"   {t:12s} rate {v['rate_median']:.3f} spread {v['rate_spread_median']:+.2f} higher-priced {v['share_higher_priced']:.1%}"
                  f" LTV {v['loan_to_value_median']:.0f} DTI50+ {v['debt_to_income_50_percent_or_more']:.0%} income {v['income_median_thousands']:.0f}k"
                  f" value {v['property_value_median']:,.0f} Ghent {v['property_value_median_ghent_tracts']}")
        print("   2-4 homes:", L["buildings_of_2_to_4_homes_bought"], "| investors:", L["investor_purchases"])
    print("rates:", {k: (round(v, 4) if isinstance(v, float) else v) for k, v in rates.items()})
    for k, v in case.items():
        print(" ", k, {kk: round(vv) if isinstance(vv, float) else vv for kk, vv in v.items()} if isinstance(v, dict) else round(v))


if __name__ == "__main__":
    main()
