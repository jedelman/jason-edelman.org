"""Actors and the path: who holds what today, and what each bargain on the way could be held out for.

Jason, 2026-12-12: "All of these options that we've framed as policy are actually going to be complex negotiations.
Let's set up an actor model for the current economy and consider what it would take to get here, step by step; the
process will inform the destination".

A first version. It makes no new layout and moves no existing number. It reads the five-floor money model
(output/flows_five.json), the cities' parcels by owner type (output/parcels_region.json), how long households have
stayed (output/turnover.json) and the Census's building permits (raw/bps/co<year>a.txt), and asks five things:

  1. the cast: how many of each actor, and what they hold;
  2. the new city's ground: what it is worth today, what it is worth once the people have moved, who holds it, and how
     much above today's price the fund can pay before ground rent no longer clears the bonds; and what the ground
     is worth to its owners once they believe the plan;
  3. a rented home on ground given back: what it is worth to its owner with no plan, with a plan that is believed, and
     under the model's swap, and what it is worth to the fund;
  4. the clocks: how fast homes change hands on their own and how fast the region builds, and what the builders' pace
     does to the fund;
  5. the bond buyers: how many times ground rent covers the interest, year by year, against the coverage the region's
     own utilities promise their bondholders;
  6. step 1, played: the new city's ground held four ways (bought, for shares, charged, leased to builders), with a
     developer as the owner's other buyer.

Run from data/:  python3 scripts/actors.py        (after LAYOUT=five python3 scripts/unsprawl_flows.py)
Writes output/actors_five.json.
"""
import csv, json, os
import numpy as np

DATA = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
J = lambda name: json.load(open(os.path.join(DATA, "output", name)))
F, PR, TURN = J("flows_five.json"), J("parcels_region.json"), J("turnover.json")["places"]
R = F["climate_fund_region"]; PF = R["rate"]["permanent_fund"]
y = F["yields"]["net"]["0.4"]                      # what a landlord nets on value, the model's ground-rent yield
T = F["assume"]["term_years"]["value"]
START = PF["starts"]
RATES = {k: v["real_rate"] for k, v in PF["priced_against"].items()}
TRE = RATES["the public's rate (30-year inflation-protected Treasuries)"]; AAA = RATES["Aaa corporate bonds"]
CAR = F["climate_fund"]["car_saving_per_household"]
HH0, HH1 = R["households_on_trust_ground"]["today"], R["households_on_trust_ground"]["after"]

# ---- the fund's path, rebuilt from its published parts and checked against the money model ---------------------------
L0 = PF["spends"]["land_at_the_start"]
FARM = R["farmland"]
GBV = sum(v["given_back_value"] for v in R["by_city"].values())           # homes on ground given back, today's value
SWAPS = PF["spends"]["swaps_over_the_term"]                                # (GBV - FARM) / 2 + FARM
assert abs(((GBV - FARM) / 2 + FARM) / SWAPS - 1) < 1e-6
RENT0, RENT1 = PF["ground_rent_a_year"]["at_the_start"], PF["ground_rent_a_year"]["after_the_move"]
YEARS, NP = 400.0, 80000
tp = (np.arange(NP) + 0.5) * YEARS / NP
dtp = YEARS / NP
te = tp + dtp / 2

def streams(term=T, land=L0, rent_scale=1.0):
    """Swaps and rent a year when the move takes `term` years: the same schedule and ramp, stretched."""
    ramp = np.minimum(tp / term, 1.0)
    rent = (RENT0 + (RENT1 - RENT0) * ramp) * rent_scale
    swap = np.where(tp < term, ((GBV - FARM) * (1 - tp / term) + FARM) / term, 0.0)
    return land, swap, rent

def npv(r, **kw):
    land, swap, rent = streams(**kw)
    return float(((rent - swap) * np.exp(-r * tp)).sum() * dtp - land)

def solve(fn, lo=0.0005, hi=0.20):
    for _ in range(60):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if fn(mid) < 0 else (lo, mid)
    return (lo + hi) / 2

def returns(**kw):                                 # the real rate at which rent for ever just repays the uses
    return solve(lambda r: -npv(r, **kw))

def cleared(r, **kw):
    land, swap, rent = streams(**kw)
    D = np.exp(r * te) * (land + np.cumsum((swap - rent) * np.exp(-r * tp)) * dtp)
    hit = np.nonzero(D <= 0)[0]
    return (START + float(te[hit[0]])) if len(hit) else None

base_r, base_c = returns(), cleared(AAA)
assert abs(base_r - PF["the_venture_returns_for_ever"]["on_ground_rent"]) < 2e-5
assert abs(base_c - PF["priced_against"]["Aaa corporate bonds"]["cleared_in"]) < 0.2

# ---- 1. the cast -------------------------------------------------------------------------------------------------------
fr = F["households"]["frame"]
cast = {
    "households_in_the_models_frame": fr["households"],
    "owner_households": fr["owners"], "of_which_with_a_mortgage": fr["owners_with_mortgage"],
    "renter_households": fr["renters"], "rent_paid_a_year": fr["rent"],
    "owner_occupied_value": fr["owner_value"],
    "homes_on_ground_given_back": sum(v["homes_given_back"] for v in R["by_city"].values()),
    "their_value_today": GBV, "of_which_land": sum(v["given_back_land"] for v in R["by_city"].values()),
    "households_on_the_new_citys_ground_today": HH0, "households_there_after": HH1,
    "households_that_move_onto_it": HH1 - HH0,
    "seven_cities_real_estate_tax_a_year": F["loop"]["parts"]["real_property_tax"],
}

# ---- 2. the new city's ground --------------------------------------------------------------------------------------------
KINDS = {"companies": ("entity", "sfr_operator", "bank"), "individuals and family trusts": ("individual", "trust"),
         "public": ("public",), "nonprofits and institutions": ("nonprofit", "institution")}
def holders(ground, key):
    by, cities = {k: 0.0 for k in KINDS}, []
    for c, v in PR["cities"].items():
        o = (v.get("owners") or {}).get(ground) or {}
        tot = sum(x.get(key) or 0.0 for x in o.values())
        if tot <= 0:
            continue
        cities.append(c)
        for k, types in KINDS.items():
            by[k] += sum((o.get(t) or {}).get(key) or 0.0 for t in types)
    s = sum(by.values())
    return {"cities": cities, "value": s, "share": {k: v / s for k, v in by.items()}}

worth_after = RENT1 / y
worth_after_car = (RENT1 + CAR * HH1) / y
room = {name: npv(r) for name, r in (("the Treasury's rate", TRE), ("Aaa corporate bonds", AAA))}
# What the ground is worth to its owners, at their own yield, if they are sure the people come and they keep the rent.
_, _, rent_ramp = streams()
believed = float((rent_ramp * np.exp(-y * tp)).sum() * dtp)
new_city = {
    "land_today": L0, "worth_after_the_move_at_ground_rent": worth_after,
    "worth_after_the_move_with_the_car_saving_bid_in": worth_after_car,
    "times_todays": worth_after / L0, "the_gain_if_it_stays_private": worth_after - L0,
    "held_today_by_land_value": holders("new city", "land"),
    "the_most_the_fund_can_pay_and_still_clear": {
        name: {"real_rate": r, "above_todays_price": room[name], "price": L0 + room[name],
               "times_todays": (L0 + room[name]) / L0, "share_of_the_gain": room[name] / (worth_after - L0)}
        for name, r in (("the Treasury's rate", TRE), ("Aaa corporate bonds", AAA))},
    "the_venture_returns_if_the_fund_pays": {f"{m:g} times today's": returns(land=L0 * m) for m in (1, 1.5, 2, 3, 5, 10)},
    "worth_to_its_owners_if_the_plan_is_believed": {
        "value": believed, "times_todays": believed / L0,
        "what": "The rent on this ground as the people move in, kept for ever, at the landlord's own yield.",
        "the_odds_an_owner_can_put_on_the_plan_before_the_fund_cannot_pay_the_price": {
            name: room[name] / (believed - L0) for name in room},
        "note": "An owner who puts odds b on the plan asks today's price plus b times the difference. Past these odds"
                " the asking price is more than ground rent can repay at that bond price.",
    },
    "note": "The gain is the model's premise: ground rent moves in with the people. The fund's sums assume it buys"
            " this ground at today's value.",
}

# ---- 3. a rented home on ground given back ---------------------------------------------------------------------------------
# Per dollar of today's value. The tenant leaves at a time spread evenly over the term (the model's ramp).
m = (np.arange(20000) + 0.5) * T / 20000
hold = float(np.mean(1 - np.exp(-y * m)))                                  # rent to the day the tenant leaves, at y
rule = float(np.mean(1 - np.exp(-y * m) + np.exp(-y * m) * (1 - m / T)))   # and then the swap, on the schedule
fund_value = lambda r: float(np.mean(y * (1 - np.exp(-r * m)) / r))        # the same rent, to the fund, at its rate
paid_rule = lambda r: float(np.mean(np.exp(-r * m) * (1 - m / T)))         # what the fund pays under the rule, at its rate
rented_value = fr["rent"] / F["yields"]["gross"] * (HH1 - HH0) / fr["households"]
gb_holders = holders("given back", "tot")
swap = {
    "per_dollar_of_todays_value": {
        "to_its_owner_with_no_plan": 1.0,
        "to_its_owner_if_the_plan_is_believed_and_there_is_no_swap": hold,
        "to_its_owner_under_the_models_swap": rule,
        "the_swap_is_worth_to_the_owner": rule - hold,
        "the_fund_pays_under_the_models_swap": {"at_the_treasurys_rate": paid_rule(TRE), "at_the_aaa_price": paid_rule(AAA)},
        "to_the_fund_if_it_bought_at_the_start_and_took_the_rent": {"at_the_treasurys_rate": fund_value(TRE),
                                                                    "at_the_aaa_price": fund_value(AAA)},
        "paid_at_the_start_on_the_schedule": 1.0},
    "rented_homes_on_ground_given_back_estimate": rented_value,
    "the_swap_is_worth_to_their_owners_estimate": (rule - hold) * rented_value,
    "held_today_by_value": gb_holders,
    "note": "Values at the landlord's own yield unless marked. 'Believed' means the owner expects the tenant to leave"
            " and nobody to follow. The rented value is an estimate: the frame's rent over the gross yield, times"
            " the share of households that move.",
}

# ---- 4. the clocks ---------------------------------------------------------------------------------------------------------
CITY = {"550": "Chesapeake", "650": "Hampton", "700": "Newport News", "710": "Norfolk", "740": "Portsmouth",
        "800": "Suffolk", "810": "Virginia Beach"}
permits = {}
for yr in range(2019, 2025):
    row = {"one_unit": 0, "two_to_four": 0, "five_or_more": 0}
    with open(os.path.join(DATA, "raw", "bps", f"co{yr}a.txt"), encoding="latin-1") as fh:
        for r in csv.reader(fh):
            if len(r) > 17 and r[1].strip() == "51" and r[2].strip() in CITY:
                row["one_unit"] += int(r[7]); row["two_to_four"] += int(r[10]) + int(r[13]); row["five_or_more"] += int(r[16])
    row["all"] = sum(row.values()); permits[str(yr)] = row
pace = float(np.mean([v["all"] for v in permits.values()]))
pace5 = float(np.mean([v["five_or_more"] for v in permits.values()]))
need = (HH1 - HH0) / T
def at_pace(mult):
    term = (HH1 - HH0) / (pace * mult)
    return {"homes_a_year": pace * mult, "the_move_takes_years": term, "done_in": START + term,
            "the_venture_returns": returns(term=term), "cleared_at_the_aaa_price": cleared(AAA, term=term),
            "cleared_at_the_treasurys_rate": cleared(TRE, term=term)}
clocks = {
    "homes_permitted_a_year_seven_cities": permits, "average_2019_2024": pace, "of_which_in_buildings_of_five_or_more": pace5,
    "homes_the_move_needs_a_year": need, "times_todays_pace": need / pace, "times_todays_apartment_pace": need / pace5,
    "if_the_region_builds_at": {f"{k:g} times today's pace": at_pace(k) for k in (1, 2, need / pace, 5)},
    "owners_who_moved_in_2020_or_later": {c: v["owners_moved_in_2020_or_later"]["share"] for c, v in TURN.items()
                                          if "owners_moved_in_2020_or_later" in v},
    "households_in_their_home_since_1999_or_earlier": {c: v["households_moved_in_1999_or_earlier"]["share"]
                                                       for c, v in TURN.items() if "households_moved_in_1999_or_earlier" in v},
    "note": "A slower move stretches the swap schedule and the rent ramp alike. Permits are the Census's Building"
            " Permits Survey, county files, units authorized.",
}

# ---- 5. the bond buyers --------------------------------------------------------------------------------------------------
CM = R["commercial_ground_at_market"]
ramp0 = np.minimum(tp / T, 1.0)
com_t = (CM["land_on_new_city_ground"] + CM["land_on_shops_ground_given_back"] * ramp0) * y
res_t = RENT0 + (RENT1 - RENT0) * ramp0 - com_t
assert abs(com_t[-1] / PF["ground_rent_a_year"]["of_which_commercial"] - 1) < 1e-6
swap0 = np.where(tp < T, ((GBV - FARM) * (1 - tp / T) + FARM) / T, 0.0)
def cover(k, r=AAA, land=L0, keep=1.0):
    inc = (k * res_t + com_t) * keep
    D = np.exp(r * te) * (land + np.cumsum((swap0 - inc) * np.exp(-r * tp)) * dtp)
    hit = np.nonzero(D <= 0)[0]
    n = hit[0] if len(hit) else NP
    cov = inc[:n] / (D[:n] * r)
    short = np.maximum(D[:n] * r - inc[:n], 0.0)                 # interest that rent does not cover, a year
    under = np.nonzero(cov < 1)[0]
    def stays(x):                                               # the year coverage reaches x and stays there
        below = np.nonzero(cov < x)[0]
        return START if not len(below) else (START + float(te[below[-1]]) if below[-1] < n - 1 else None)
    i, pk = int(np.argmin(cov)), int(np.argmax(D[:n]))
    return {"at_the_start": float(cov[0]), "lowest": float(cov[i]), "in": START + float(te[i]),
            "below_1_from": (START + float(te[under[0]])) if len(under) else None,
            "below_1_until": (START + float(te[under[-1]])) if len(under) else None,
            "interest_borrowed_because_rent_fell_short": float(short.sum() * dtp),
            "the_most_in_one_year": float(short.max()),
            "at_the_debts_peak": float(cov[pk]), "peak_year": START + float(te[pk]),
            "stays_above_1.15_from": stays(1.15), "stays_above_1.2_from": stays(1.2), "stays_above_1.4_from": stays(1.4),
            "cleared_in": (START + float(te[n])) if n < NP else None}
PFK = {k: v["households_pay_of_ground_rent"] for k, v in PF["at_the_aaa_rate_if_households_pay"].items() if isinstance(v, dict)}
SHARES = sorted(set(PFK.values()) | {1.25, 1.36})           # the fund's own four shares ("1.15" is the 115.26% that clears by 2084), and two more
bonds = {
    "rent_over_interest_at_the_aaa_price_if_households_pay": {f"{k:.2f}": dict(cover(k), households_pay_of_ground_rent=k) for k in SHARES},
    "rent_over_interest_at_the_treasurys_rate_on_ground_rent": cover(1.0, TRE),
    "what_the_regions_utilities_promise": {
        "the sanitation district's trust agreement": 1.2, "the sanitation district's own policy": 1.4,
        "Virginia Beach's water and sewer bonds": 1.15},
    "note": "Ours is rent over interest alone. The utilities' covenants are income over debt service, principal"
            " included, so they ask more than the same number here. During the move the fund is still borrowing to pay"
            " swaps; no principal is repaid until the debt peaks, and for some years rent does not cover the interest.",
}
# The model's rates are real, so its bonds behave like inflation-indexed ones: interest at the real rate on a balance that
# keeps pace with prices. An ordinary fixed-rate bond pays the nominal rate in cash, so cash coverage is ours times r / (r + pi).
PI = R["rate"]["bonds"]["expected_inflation"]
cash = AAA / (AAA + PI)
k_cash = solve(lambda k: cover(k)["lowest"] - 1 / cash, 1.0, 4.0)      # coverage rises with the share households pay
take = (PF["ground_rent_a_year"]["from_households"] + CAR * HH1) / PF["ground_rent_a_year"]["from_households"]
g0 = bonds["rent_over_interest_at_the_aaa_price_if_households_pay"]["1.00"]
bonds["with_ordinary_fixed_rate_bonds"] = {
    "expected_inflation": PI, "nominal_rate": AAA + PI, "cash_coverage_is_ours_times": cash,
    "on_ground_rent": {"lowest": g0["lowest"] * cash, "at_the_debts_peak": g0["at_the_debts_peak"] * cash},
    "households_would_pay_of_ground_rent_for_cash_to_cover_interest_every_year": k_cash,
    "all_the_market_would_take_is_of_ground_rent": take,
    "note": "In real terms the two are the same debt: inflation repays the fixed-rate bond's principal for the borrower."
            " But covenants are tested in cash.",
}

for k in ("1.00", "1.05", "1.10", "1.15"):                 # the same path the fund reports: its peak and its clearing year
    v, pf = bonds["rent_over_interest_at_the_aaa_price_if_households_pay"][k], PF["at_the_aaa_rate_if_households_pay"][k]
    assert abs(v["at_the_debts_peak"] - pf["rent_over_interest_at_the_peak"]) < 5e-3, (k, v["at_the_debts_peak"], pf["rent_over_interest_at_the_peak"])
    assert abs(v["cleared_in"] - pf["cleared_in"]) < 0.2, k

# ---- 6. step 1, played: four ways to hold the new city's ground ---------------------------------------------------------
# Jason, 2026-12-12, on who was missing from the cast: "Developers!" A developer is the landowner's other buyer.
# The plays differ in who pays whom and when, not in the layout. Each is tested the same way: does rent still clear
# the fund's debt, and is the owner no worse off than today?
pv = lambda x, r: float((x * np.exp(-r * tp)).sum() * dtp)
rent_k = lambda k: k * res_t + com_t                      # what the ground brings in if households pay k of ground rent
TAKE = take                                                # all the market would take, as a multiple of ground rent
PAYS = {"ground rent": 1.0, "115% of ground rent": PFK["1.15"], "125% of ground rent": 1.25, "all the market would take": TAKE}
PRICED = {"the Treasury's rate": TRE, "Aaa corporate bonds": AAA}
BUILD = 240000.0                                           # a home's building cost on the gradient, README "What a floor costs"

def play(r, k):
    rk, sw = pv(rent_k(k), r), pv(swap0, r)
    room_k = rk - sw - L0
    own = pv(rent_k(k), y)                                  # the same rent, to an owner, at the landlord's yield
    s_max, s_min = 1 - sw / rk, L0 / own
    up = pv(rent_k(k) - rent_k(k)[0], r)                    # the rent above today's, to the fund
    d = {
        "the_ground_brings_in_to_the_fund": rk, "the_swaps_cost_the_fund": sw,
        "buy": {"the_most_the_fund_can_pay": L0 + room_k, "times_todays": (L0 + room_k) / L0,
                "the_odds_an_owner_or_rival_buyer_can_put_on_the_plan": room_k / (own - L0),
                "the_least_of_the_ground_the_fund_must_hold_at_todays_price": sw / (rk - L0)},
        "shares": {"the_most_of_the_rent_the_fund_can_give_up": s_max,
                   "the_least_that_leaves_an_owner_no_worse_off_at_the_landlords_yield": s_min,
                   "a_deal_exists": bool(s_max >= s_min),
                   "that_least_share_costs_the_fund": s_min * rk, "times_todays_price": s_min * rk / L0,
                   "cheaper_than_cash_once_owners_put_the_plans_odds_above": (s_min * rk - L0) / (own - L0),
                   "the_yield_at_which_owners_would_have_to_value_the_share": solve(lambda x: L0 - s_max * pv(rent_k(k), x))
                   if s_max > 0 else None},
        "a_charge_on_the_gain": {"the_rent_above_todays_to_the_fund": up, "the_share_of_it_the_charge_must_take": sw / up,
                                 "possible": bool(sw / up <= 1)},
    }
    return d

today_to_fund = {name: RENT0 / r for name, r in PRICED.items()}
# A bond that pays the owner what the land nets today: face y / r times today's price, at the fund's rate r.
def k_for_price(mult, r):                                  # the share of ground rent at which the fund can pay mult times today's
    return solve(lambda k: pv(rent_k(k) - swap0, r) - mult * L0, 0.5, 3.0)
income_bond = {name: {"face_times_todays_price": y / r, "households_pay_of_ground_rent_for_the_fund_to_afford_it": k_for_price(y / r, r)}
               for name, r in PRICED.items()}
CDA_CAP = 0.0025                                           # Code of Virginia 15.2-5158(A)(3): $.25 per $100 unless every owner asks
prize = {f"{m:g} times today's": solve(lambda x: m * L0 - pv(rent_ramp, x)) for m in (1, 1.5, 2, 3, believed / L0)}
s_keep = L0 / believed
land_home = worth_after / HH1
step1 = {
    "what": "The new city's ground, held four ways. A developer or any other buyer is the owner's alternative to the fund.",
    "todays_rent_on_this_ground_is_worth_to_the_fund": {
        name: {"value": v, "above_todays_price": v - L0, "the_funds_whole_room": room[name],
               "so_the_gain_alone_net_of_swaps": room[name] - (v - L0)} for name, v in today_to_fund.items()},
    "if_households_pay": {pn: {rn: play(r, k) for rn, r in PRICED.items()} for pn, k in PAYS.items()},
    "what_a_buyer_earns_holding_it_through_the_move": {
        "real_return_a_year_if_it_pays": prize,
        "note": "The plan certain, the rent kept, no swaps paid. At the believed value the return is the landlord's own yield."},
    "shares_and_the_bond_buyers": {
        "owners_keep_of_the_rent": s_keep,
        "on_ground_rent_at_the_aaa_price": {"cleared_in": cleared(AAA, land=0.0, rent_scale=1 - s_keep)},      # never
        "at_125_percent_at_the_aaa_price": cover(1.25, AAA, land=0.0, keep=1 - s_keep),
        "note": "The fund borrows nothing for land and keeps the rest of the rent."},
    "lease_to_builders": {
        "land_under_a_home_after_the_move": land_home, "a_homes_building_cost": BUILD,
        "land_share_of_a_homes_cost_if_the_builder_had_to_buy_it": land_home / (land_home + BUILD),
        "land_the_builders_need_not_finance_a_year": land_home * need, "building_a_year": BUILD * need,
        "note": "Land at ground rent over the landlord's yield, after the move. Building cost is the README's national-average figure."},
    "land_for_a_bond_that_pays_todays_rent": dict(income_bond, note="The owner's income is unchanged and indexed; the rise goes to the trust."),
    "at_the_funds_ceiling_a_bond_pays_of_todays_net_rent": {name: (L0 + room[name]) / L0 * r / y for name, r in PRICED.items()},
    "virginias_special_tax_cap": {"rate_on_assessed_value": CDA_CAP, "as_a_share_of_ground_rent_on_land": CDA_CAP / y,
                                  "a_year_on_the_new_citys_land_after_the_move": CDA_CAP * worth_after,
                                  "a_year_with_the_buildings": CDA_CAP * (worth_after + BUILD * HH1)},
    "public_head_start": {"share_of_land_value_four_cities": new_city["held_today_by_land_value"]["share"]["public"],
                          "at_that_share_of_all_the_new_citys_ground": new_city["held_today_by_land_value"]["share"]["public"] * L0},
    "the_gain_the_zoning_decides": worth_after - L0,
}
b1 = step1["if_households_pay"]["ground rent"]["Aaa corporate bonds"]["buy"]
assert abs(b1["the_most_the_fund_can_pay"] - (L0 + room["Aaa corporate bonds"])) < 1e6 * 5          # the same ceiling as block 2
assert abs(prize[f"{believed / L0:g} times today's"] - y) < 1e-4

out = {"what": __doc__.split("\n")[0], "layout": "five", "yield": y, "term_years": T,
       "cast": cast, "new_city_ground": new_city, "a_rented_home_on_ground_given_back": swap, "clocks": clocks,
       "bond_buyers": bonds, "step_1_played": step1,
       "checks": {"the_venture_returns": base_r, "cleared_at_the_aaa_price": base_c}}
json.dump(out, open(os.path.join(DATA, "output", "actors_five.json"), "w"), indent=1)

B = lambda v: f"${v / 1e9:,.2f}B"
print("cast:", {k: (B(v) if v > 1e8 else round(v)) for k, v in cast.items()})
print("new city's ground: today", B(L0), "| after the move", B(worth_after), f"({worth_after / L0:.1f}x) | with the car saving", B(worth_after_car))
print("  held by:", new_city["held_today_by_land_value"]["cities"], {k: round(v, 3) for k, v in new_city["held_today_by_land_value"]["share"].items()},
      "of", B(new_city["held_today_by_land_value"]["value"]))
for k, v in new_city["the_most_the_fund_can_pay_and_still_clear"].items():
    print(f"  most the fund can pay at {k}: {B(v['price'])} = {v['times_todays']:.2f}x today's; {v['share_of_the_gain']:.1%} of the gain")
print("  returns if it pays:", {k: f"{v:.2%}" for k, v in new_city["the_venture_returns_if_the_fund_pays"].items()})
pd = swap["per_dollar_of_todays_value"]
print("a rented home, per dollar: believed, no swap", round(hold, 3), "| model's swap", round(rule, 3), "| swap worth", round(rule - hold, 3),
      "| fund pays (rule)", {k: round(v, 3) for k, v in pd["the_fund_pays_under_the_models_swap"].items()},
      "| worth to the fund", {k: round(v, 3) for k, v in pd["to_the_fund_if_it_bought_at_the_start_and_took_the_rent"].items()})
print("  rented value est.", B(rented_value), "| swap worth to owners", B(swap["the_swap_is_worth_to_their_owners_estimate"]),
      "| given back held by", gb_holders["cities"], {k: round(v, 3) for k, v in gb_holders["share"].items()})
print("clocks: permits avg", round(pace), "of which 5+", round(pace5), "| needed", round(need), f"= {need / pace:.2f}x all, {need / pace5:.1f}x apartments")
for k, v in clocks["if_the_region_builds_at"].items():
    print(f"  {k}: {v['homes_a_year']:,.0f}/y, move takes {v['the_move_takes_years']:.1f} y (to {v['done_in']:.0f}); returns {v['the_venture_returns']:.2%};"
          f" cleared Aaa {v['cleared_at_the_aaa_price'] and round(v['cleared_at_the_aaa_price'])}, Treasury {v['cleared_at_the_treasurys_rate'] and round(v['cleared_at_the_treasurys_rate'])}")
b = new_city["worth_to_its_owners_if_the_plan_is_believed"]
print("believed: the new city's ground is worth", B(b["value"]), f"= {b['times_todays']:.2f}x today's to its owners; odds before the fund can't pay:",
      {k: f"{v:.1%}" for k, v in b["the_odds_an_owner_can_put_on_the_plan_before_the_fund_cannot_pay_the_price"].items()})
rnd = lambda x: x and round(x, 1)
for k, v in list(bonds["rent_over_interest_at_the_aaa_price_if_households_pay"].items()) + [("1.00 @Treasury", bonds["rent_over_interest_at_the_treasurys_rate_on_ground_rent"])]:
    print(f"  households pay {k}: start {v['at_the_start']:.2f}; lowest {v['lowest']:.3f} in {v['in']:.0f}; below 1 from", rnd(v["below_1_from"]), "to", rnd(v["below_1_until"]),
          f"| interest borrowed {B(v['interest_borrowed_because_rent_fell_short'])} (most {B(v['the_most_in_one_year'])}/y) | at the peak {v['at_the_debts_peak']:.3f} ({v['peak_year']:.0f})",
          "| above 1.15 from", rnd(v["stays_above_1.15_from"]), "| 1.2 from", rnd(v["stays_above_1.2_from"]), "| 1.4 from", rnd(v["stays_above_1.4_from"]), "| cleared", rnd(v["cleared_in"]))
c = bonds["with_ordinary_fixed_rate_bonds"]
print(f"ordinary bonds: nominal {c['nominal_rate']:.2%}; cash coverage = ours x {c['cash_coverage_is_ours_times']:.3f}; on ground rent lowest {c['on_ground_rent']['lowest']:.2f}, at the peak {c['on_ground_rent']['at_the_debts_peak']:.2f};"
      f" households would pay {c['households_would_pay_of_ground_rent_for_cash_to_cover_interest_every_year']:.2f} of ground rent; the market takes {c['all_the_market_would_take_is_of_ground_rent']:.3f}")
print("step 1, played. Today's rent on the ground is worth to the fund:", {k: (B(v["value"]), "room", B(v["the_funds_whole_room"]), "gain alone net of swaps", B(v["so_the_gain_alone_net_of_swaps"])) for k, v in step1["todays_rent_on_this_ground_is_worth_to_the_fund"].items()})
for pn, by in step1["if_households_pay"].items():
    for rn, d in by.items():
        print(f"  {pn} @ {rn}: buy up to {d['buy']['times_todays']:.2f}x (odds {d['buy']['the_odds_an_owner_or_rival_buyer_can_put_on_the_plan']:.1%}); must hold {d['buy']['the_least_of_the_ground_the_fund_must_hold_at_todays_price']:.1%} |"
              f" shares: fund can give {d['shares']['the_most_of_the_rent_the_fund_can_give_up']:.1%}, owners need {d['shares']['the_least_that_leaves_an_owner_no_worse_off_at_the_landlords_yield']:.1%}, deal {d['shares']['a_deal_exists']},"
              f" owners' yield needed {d['shares']['the_yield_at_which_owners_would_have_to_value_the_share'] and round(d['shares']['the_yield_at_which_owners_would_have_to_value_the_share'], 4)} |"
              f" charge must take {d['a_charge_on_the_gain']['the_share_of_it_the_charge_must_take']:.1%} of the gain")
for pn, by in step1["if_households_pay"].items():
    d = by["Aaa corporate bonds"]["shares"]
    print(f"  {pn} @ Aaa: the least share costs the fund {B(d['that_least_share_costs_the_fund'])} = {d['times_todays_price']:.2f}x today's; cheaper than cash above odds {d['cheaper_than_cash_once_owners_put_the_plans_odds_above']:.1%}")
print("  a bond that pays today's rent:", {k: (round(v["face_times_todays_price"], 3), round(v["households_pay_of_ground_rent_for_the_fund_to_afford_it"], 4)) for k, v in income_bond.items()},
      "| at the ceiling a bond pays of today's net rent:", {k: round(v, 3) for k, v in step1["at_the_funds_ceiling_a_bond_pays_of_todays_net_rent"].items()})
c = step1["virginias_special_tax_cap"]
print(f"  Virginia's special tax cap: {c['as_a_share_of_ground_rent_on_land']:.1%} of ground rent on land; {B(c['a_year_on_the_new_citys_land_after_the_move'])}/y on land, {B(c['a_year_with_the_buildings'])}/y with buildings; rent moved in {B(RENT1 - RENT0)}/y")
print("  a buyer holding it through the move earns:", {k: f"{v:.2%}" for k, v in prize.items()})
print("  shares on ground rent at the Aaa price: cleared", step1["shares_and_the_bond_buyers"]["on_ground_rent_at_the_aaa_price"]["cleared_in"])
for k in ("at_125_percent_at_the_aaa_price",):
    v = step1["shares_and_the_bond_buyers"][k]
    print(f"  shares ({s_keep:.1%} kept by owners), {k}: lowest {v['lowest']:.3f} in {v['in']:.0f}; below 1 from", rnd(v["below_1_from"]), "to", rnd(v["below_1_until"]), "| interest borrowed", B(v["interest_borrowed_because_rent_fell_short"]), "| cleared", rnd(v["cleared_in"]))
lb = step1["lease_to_builders"]
print(f"  lease to builders: land under a home ${lb['land_under_a_home_after_the_move']:,.0f} = {lb['land_share_of_a_homes_cost_if_the_builder_had_to_buy_it']:.1%} of land plus building; land builders need not finance {B(lb['land_the_builders_need_not_finance_a_year'])}/y; building {B(lb['building_a_year'])}/y")
print("  public head start:", f"{step1['public_head_start']['share_of_land_value_four_cities']:.1%}", B(step1["public_head_start"]["at_that_share_of_all_the_new_citys_ground"]), "| the gain the zoning decides", B(step1["the_gain_the_zoning_decides"]))
