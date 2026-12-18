"""Where a Ghent league's money goes, and who it leaves behind.

Jason, 12-15: "A lot of these numbers aren't feasible for regular folks in Hampton Roads ($100k in equity is a real
stretch unless you're moving in from the suburbs); we should re-examine the rent burden to see where our
political-economic levers are based on the actual flow of income through Ghent"

  ledger     a year of the households' income and what goes to rent, to owners' housing costs and to cars, renters and
             owners apart (ACS 2019-2023 aggregates: B19025 income, B25120 income by tenure (tract), B25065 gross rent,
             B25089 owner costs, B25046 vehicles by tenure; each car at what a household of its tenure spends a car a
             year, car_cost.py: CEX 2025 by tenure, $7,446 a renter's and $6,143 an owner's; AAA's new car, $10,992,
             as the high case)
  burden     renters by income band and gross rent as a share of income (B25074, B25070); and from the PUMS, Norfolk's
             PUMA 71002 (it holds the League's tracts 3700, 4002 and 4900), renting households reweighted to the
             League's renters' income bands, with rent and cars together
  reach      the income a rent needs at 30% of income, and the League's renters who have it: today's median rent, the
             trust's rent at cost while its bonds run and once they are repaid (ghent_trust{tag}.json), and the new
             one-person home at cost (ghent_rent{tag}.json)
  jobs       the jobs located in the league (LODES 2024 WAC) by earnings band and sector, and where their holders live
             (OD main and aux); the league's own working residents by earnings band (RAC)
  owners     the league's rented buildings by owner type (ghent_trust{tag}.json, from the assessor's roll; no names)
  city       the league's assessed value and its real estate tax at $1.23 per $100 (FY2026 ordinance), and what a
             service district would raise for each 10 cents per $100
  equity     what renters hold: the Federal Reserve's Survey of Consumer Finances 2022 (Changes in U.S. Family
             Finances from 2019 to 2022, October 2023, Table 2): median net worth of renters or other non-owners
             $10,400, of all families $192,900, of families whose head is under 35 $39,000; against a home's price

Weights: a block group's (or tract's) counts are taken in proportion to the share of its 2020 census housing units
(blocks' HU100) inside the league. ghent_rent.py weights by housing units against households, which overcounts
households where homes stand empty; the counts here replace its.

Run from data/: GHENT_AREA=gnl python3 scripts/ghent_income.py   (writes output/ghent_income{tag}.json)
"""
import collections, csv, gzip, json, math, os, sys
import numpy as np

DATA = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW, OUT = os.path.join(DATA, "raw"), os.path.join(DATA, "output")
sys.path.insert(0, os.path.join(DATA, "scripts"))
import car_cost as CC
import ghent_buses as GB  # noqa: E402
from ghent_jobs import SECTORS  # noqa: E402

TAX = 1.23 / 100                       # Norfolk, real estate, per dollar of assessed value (FY2026 ordinance)
DISTRICT = 0.10 / 100                  # a service district levy of 10 cents per $100, for scale
SCF = {"renters_median_net_worth": 10400, "all_families_median_net_worth": 192900, "under_35_median_net_worth": 39000,
       "source": "Federal Reserve, Changes in U.S. Family Finances from 2019 to 2022 (October 2023), Table 2, "
                 "2022 dollars"}
BANDS = ["under $10k", "$10k-20k", "$20k-35k", "$35k-50k", "$50k-75k", "$75k-100k", "$100k+"]
EDGES = [0, 10000, 20000, 35000, 50000, 75000, 100000, math.inf]
B25074_BAND = {b: 2 + 9 * i for i, b in enumerate(BANDS)}          # first line of each band
B25074_PCT = ["<20%", "20-25%", "25-30%", "30-35%", "35-40%", "40-50%", "50%+", "not computed"]
HR = {"51550", "51650", "51700", "51710", "51740", "51800", "51810", "51830", "51093", "51095", "51199", "51073",
      "51115", "51175", "51181", "37053", "37029", "37139", "37143"}   # Hampton Roads (Virginia Beach-Chesapeake MSA)
PUMA = "71002"


def table(t, level="bg"):
    return {r["GEO_ID"][-12 if level == "bg" else -11:]: r for r in csv.DictReader(open(os.path.join(RAW, f"acs_{t}_{level}.csv")))}


def num(r, k):
    try:
        return float(r[k])
    except (KeyError, ValueError, TypeError):
        return None


def wmedian(x, w):
    o = np.argsort(x); x, w = np.asarray(x)[o], np.asarray(w)[o]
    c = np.cumsum(w)
    return float(x[np.searchsorted(c, c[-1] / 2)])


def band_of(inc):
    for i in range(len(BANDS)):
        if EDGES[i] <= inc < EDGES[i + 1]:
            return BANDS[i]
    return BANDS[0]


def main():
    tag = GB.AREA_TAG
    blocks, poly = GB.ghent_blocks()
    hu_in_bg, hu_in_tr = collections.Counter(), collections.Counter()
    for g, _la, _lo, _p, hu in blocks:
        hu_in_bg[g[:12]] += hu; hu_in_tr[g[:11]] += hu
    hu_bg, hu_tr = collections.Counter(), collections.Counter()
    for r in csv.DictReader(open(os.path.join(RAW, "census_blocks_2020.csv"))):
        hu_bg[r["GEOID"][:12]] += int(r["HU100"]); hu_tr[r["GEOID"][:11]] += int(r["HU100"])
    wb = {g: hu_in_bg[g] / hu_bg[g] for g in hu_in_bg if hu_bg[g]}
    wt = {g: hu_in_tr[g] / hu_tr[g] for g in hu_in_tr if hu_tr[g]}

    T = {t: table(t) for t in ("b25003", "b19001", "b19025", "b25065", "b25064", "b25089", "b25046", "b25070", "b25074",
                               "b17017", "b25044")}
    TT = {t: table(t, "tract") for t in ("b25118", "b25120", "b25119")}

    def bsum(t, k, fill=None):
        s, missing = 0.0, []
        for g, w in wb.items():
            v = num(T[t].get(g, {}), k)
            if v is None:
                missing.append(g)
                v = fill(g) if fill else 0.0
            s += w * v
        return s, missing

    hh, _ = bsum("b25003", "B25003_E001")
    owners, _ = bsum("b25003", "B25003_E002")
    renters, _ = bsum("b25003", "B25003_E003")
    income, _ = bsum("b19025", "B19025_E001")
    rent_m, miss_rent = bsum("b25065", "B25065_E001")
    cars_own, _ = bsum("b25046", "B25046_E002")
    cars_rent, _ = bsum("b25046", "B25046_E003")
    poor, _ = bsum("b17017", "B17017_E002")
    poor_all, _ = bsum("b17017", "B17017_E001")
    nocar_r, _ = bsum("b25044", "B25044_E010")
    # owner costs: where a block group's aggregate is suppressed, its owners at the others' average
    have = [g for g in wb if num(T["b25089"].get(g, {}), "B25089_E001") is not None]
    per_owner = sum(num(T["b25089"][g], "B25089_E001") for g in have) / sum(num(T["b25003"][g], "B25003_E002") for g in have)
    own_m, miss_own = bsum("b25089", "B25089_E001", fill=lambda g: per_owner * (num(T["b25003"][g], "B25003_E002") or 0))
    # renters' share of income: B25120 is published by tract; take each tract's renters' share and apply it to the
    # block groups' income in that tract
    r_inc = 0.0
    for g, w in wb.items():
        tr = TT["b25120"].get(g[:11], {})
        sh = (num(tr, "B25120_E005") or 0) / (num(tr, "B25120_E001") or 1)
        r_inc += w * (num(T["b19025"].get(g, {}), "B19025_E001") or 0) * sh
    o_inc = income - r_inc

    car, car_own = CC.rate("renting"), CC.rate("owning")       # a car a year, renting and owning households (car_cost.py)
    ledger = {
        "households": hh, "renting": renters, "owning": owners, "people_2020": sum(b[3] for b in blocks),
        "housing_units_2020": sum(b[4] for b in blocks),
        "income": {"all": income, "renters": r_inc, "owners": o_inc,
                   "a_renting_household_mean": r_inc / renters, "an_owning_household_mean": o_inc / owners},
        "rent_gross": {"a_year": rent_m * 12, "share_of_renters_income": rent_m * 12 / r_inc},
        "owner_costs": {"a_year": own_m * 12, "share_of_owners_income": own_m * 12 / o_inc,
                        "suppressed_block_groups_filled": miss_own},
        "cars": {"cars": cars_own + cars_rent, "renters_cars": cars_rent, "owners_cars": cars_own,
                 "a_year": CC.spending(cars_rent, cars_own), "renters_a_year": cars_rent * car, "owners_a_year": cars_own * car_own,
                 "share_of_renters_income": cars_rent * car / r_inc, "share_of_owners_income": cars_own * car_own / o_inc,
                 "a_renting_household_a_year": cars_rent * car / renters, "an_owning_household_a_year": cars_own * car_own / owners,
                 "dollars_a_car": {"renting": car, "owning": car_own},
                 "at_a_new_cars_cost": {"dollars_a_car": CC.NEW_CAR, "renters_a_year": cars_rent * CC.NEW_CAR,
                                        "owners_a_year": cars_own * CC.NEW_CAR,
                                        "share_of_renters_income": cars_rent * CC.NEW_CAR / r_inc,
                                        "share_of_owners_income": cars_own * CC.NEW_CAR / o_inc,
                                        "housing_and_cars_share_of_renters_income": (rent_m * 12 + cars_rent * CC.NEW_CAR) / r_inc,
                                        "housing_and_cars_share_of_owners_income": (own_m * 12 + cars_own * CC.NEW_CAR) / o_inc}},
        "renting_households_with_no_car": nocar_r,
        "households_below_poverty": poor, "poverty_share": poor / poor_all,
    }
    ledger["housing_and_cars_share_of_income"] = {
        "renters": (rent_m * 12 + cars_rent * car) / r_inc, "owners": (own_m * 12 + cars_own * car_own) / o_inc}

    # ---- burden by income band (B25074)
    by_band = {}
    for b in BANDS:
        first = B25074_BAND[b] + 1
        cells = [bsum("b25074", f"B25074_E{first + i:03d}")[0] for i in range(8)]
        n, nc = sum(cells), sum(cells[:7])                     # burden shares of the renters it is computed for
        by_band[b] = {"renters": n, "computed": nc, "by_share_of_income": dict(zip(B25074_PCT, cells)),
                      "burdened_30": sum(cells[3:7]) / nc if nc else None, "severely_50": cells[6] / nc if nc else None}
    tot74 = sum(v["renters"] for v in by_band.values())
    comp = sum(v["computed"] for v in by_band.values())
    burden = {
        "renters_b25074": tot74, "renters_burden_computed": comp,
        "not_computed_note": "Gross rent as a share of income is not computed for renters with no cash rent or no "
                             "positive income; in the League most are in the under-$10k band (students, by our reading).",
        "by_income": by_band,
        "all_burdened_30": sum(v["by_share_of_income"][k] for v in by_band.values() for k in ("30-35%", "35-40%", "40-50%", "50%+")) / comp,
        "all_severely_50": sum(v["by_share_of_income"]["50%+"] for v in by_band.values()) / comp,
        "burdened_30_households": sum(v["by_share_of_income"][k] for v in by_band.values() for k in ("30-35%", "35-40%", "40-50%", "50%+")),
        "severely_50_households": sum(v["by_share_of_income"]["50%+"] for v in by_band.values()),
        "burdened_under_35k_share_of_burdened": sum(v["by_share_of_income"][k] for b, v in by_band.items() if b in BANDS[:3]
                                                    for k in ("30-35%", "35-40%", "40-50%", "50%+")) /
                                                sum(v["by_share_of_income"][k] for v in by_band.values()
                                                    for k in ("30-35%", "35-40%", "40-50%", "50%+")),
    }

    # ---- PUMS: rent and cars together, PUMA 71002 renters reweighted to the league's renters' income bands
    P = os.path.join(RAW, "pums", "x", "psam_h51.csv")
    rows = []
    with open(P, newline="") as fh:
        r = csv.reader(fh); h = next(r)
        ix = {c: h.index(c) for c in ("PUMA", "WGTP", "TEN", "TYPEHUGQ", "GRNTP", "ADJHSG", "ADJINC", "HINCP", "VEH", "NP")}
        for row in r:
            if row[ix["PUMA"]] != PUMA or row[ix["TYPEHUGQ"]] != "1" or row[ix["TEN"]] != "3":
                continue
            if not row[ix["GRNTP"]].strip() or not row[ix["HINCP"]].strip():
                continue
            inc = float(row[ix["HINCP"]]) * float(row[ix["ADJINC"]]) / 1e6
            rent = float(row[ix["GRNTP"]]) * float(row[ix["ADJHSG"]]) / 1e6
            veh = int(row[ix["VEH"]]) if row[ix["VEH"]].strip() else 0
            rows.append((float(row[ix["WGTP"]]), inc, rent, veh))
    pw = collections.Counter();
    for w, inc, rent, veh in rows:
        pw[band_of(inc)] += w
    target = {b: by_band[b]["renters"] for b in BANDS}
    rw = [(w * target[band_of(inc)] / pw[band_of(inc)], inc, rent, veh) for w, inc, rent, veh in rows]
    W = sum(x[0] for x in rw)

    def share(f):
        return sum(w for w, inc, rent, veh in rw if f(inc, rent, veh)) / W

    pos = lambda inc: inc > 0
    pums = {
        "puma": PUMA, "records": len(rows), "renting_households_reweighted": W,
        "rent_30": share(lambda i, r, v: pos(i) and 12 * r >= 0.30 * i),
        "rent_and_cars_45": share(lambda i, r, v: pos(i) and 12 * r + v * car >= 0.45 * i),
        "rent_and_cars_30": share(lambda i, r, v: pos(i) and 12 * r + v * car >= 0.30 * i),
        "with_a_car": share(lambda i, r, v: v >= 1),
        "median_rent_share": wmedian([12 * r / i for w, i, r, v in rw if i > 0], [w for w, i, r, v in rw if i > 0]),
        "median_rent_and_cars_share": wmedian([(12 * r + v * car) / i for w, i, r, v in rw if i > 0],
                                              [w for w, i, r, v in rw if i > 0]),
        "burdened_by_rent_with_a_car": share(lambda i, r, v: pos(i) and 12 * r >= 0.30 * i and v >= 1),
        "burdened_by_rent_no_car": share(lambda i, r, v: pos(i) and 12 * r >= 0.30 * i and v == 0),
        "burdened_whom_one_car_fewer_would_bring_under_30_of_rent_and_cars":
            share(lambda i, r, v: pos(i) and v >= 1 and 12 * r + v * car >= 0.30 * i and 12 * r + (v - 1) * car < 0.30 * i),
        "burdened_by_rent_and_cars_whom_one_car_fewer_would_bring_under_45":
            share(lambda i, r, v: pos(i) and v >= 1 and 12 * r + v * car >= 0.45 * i and 12 * r + (v - 1) * car < 0.45 * i),
        "note": "45% of income for housing and transport together is the Center for Neighborhood Technology's H+T "
                "benchmark; here transport is only the cost of the cars owned, not fares or trips.",
    }

    # ---- reach: the income a rent needs at 30%, and the league's renters who have it (B25074 bands, linear within)
    trust = json.load(open(os.path.join(OUT, f"ghent_trust{tag}.json")))
    rent_today = json.load(open(os.path.join(OUT, f"ghent_rent{tag}.json")))
    med_rent = rent_today["ghent_today"]["median_gross_rent_a_month"]
    T2 = trust["trust"]["the buildings of two or more homes"]

    def having(income_needed):
        s = 0.0
        for i, b in enumerate(BANDS):
            lo, hi = EDGES[i], EDGES[i + 1]
            n = by_band[b]["renters"]
            if income_needed <= lo:
                s += n
            elif income_needed < hi:
                s += n * ((hi - income_needed) / (hi - lo) if hi < math.inf else 0.5)
        return s / tot74

    def rent_row(m):
        need = m * 12 / 0.30
        return {"a_month": m, "income_needed_at_30": need, "share_of_renters_with_it": having(need)}

    nh = rent_today["a_new_home_on_ghents_lots"]
    one = nh["a_one_person_home_40_m2"]
    fam = nh["rent"]
    reach = {
        "median_gross_rent_today": rent_row(med_rent),
        "trust_apartments_public_rate_while_bonds_run": rent_row(T2["by_kind"]["the public's rate"]["apartments"]["a_month"]),
        "trust_two_to_four_public_rate_while_bonds_run": rent_row(T2["by_kind"]["the public's rate"]["two_to_four"]["a_month"]),
        "trust_once_repaid": rent_row(T2["once_the_bonds_are_repaid"]["a_month"]),
    }
    reach["new_one_person_home_public_rate_state_floor"] = rent_row(one["held in common, the public's rate, the state housing agency's floor"]["a_month"])
    reach["new_one_person_home_public_rate_cushions"] = rent_row(one["held in common, the public's rate, with the cushions"]["a_month"])
    reach["new_family_home_public_rate_state_floor"] = rent_row(fam["held in common, the public's rate, the state housing agency's floor"]["a_month"])

    # ---- the trust's own capital: what a member's stake does to rent at cost
    price = T2["price_a_home"]
    rate = trust["assume"]["rates"]["the public's rate"]; yrs = trust["assume"]["bond_years"]
    running = trust["running_a_home_a_month"]
    pay = lambda r, n: r / (1 - (1 + r) ** -n)
    def at_cost(stake):
        return (max(0.0, price - stake) * pay(rate, yrs)) / 12 + running
    equity = {
        **SCF,
        "price_a_home_in_the_buildings": price,
        "median_renter_net_worth_as_share_of_a_home": SCF["renters_median_net_worth"] / price,
        "rent_at_cost_no_stake": at_cost(0), "rent_at_cost_stake_10400": at_cost(10400),
        "rent_at_cost_stake_100000": at_cost(100000),
        "a_month_saved_per_10000_of_stake": at_cost(0) - at_cost(10000),
        "years_of_one_car_to_reach_median_renter_net_worth": SCF["renters_median_net_worth"] / car,
    }

    # ---- jobs located in the league, and its residents' jobs
    home = {b[0] for b in blocks}
    LB = {r["block"]: (float(r["lat"]), float(r["lon"])) for r in csv.DictReader(open(os.path.join(RAW, "lodes_blocks.csv")))}
    for r in csv.DictReader(open(os.path.join(RAW, "census_blocks_2020.csv"))):
        LB.setdefault(r["GEOID"], (float(r["INTPTLAT"]), float(r["INTPTLON"])))
    pts = [(b[1], b[2], b[3]) for b in blocks if b[3] > 0]
    Pp = sum(p for *_, p in pts)
    cen = (sum(a * p for a, _, p in pts) / Pp, sum(b * p for _, b, p in pts) / Pp)

    def read(path, key):
        c = collections.Counter()
        with gzip.open(path, "rt") as fh:
            for r in csv.DictReader(fh):
                if r[key] in home:
                    for k in ["C000", "CE01", "CE02", "CE03"] + list(SECTORS):
                        c[k] += int(r[k])
        return c

    wac = read(os.path.join(RAW, "lodes24/va_wac_S000_JT00_2024.csv.gz"), "w_geocode")
    rac = read(os.path.join(RAW, "lodes24/va_rac_S000_JT00_2024.csv.gz"), "h_geocode")
    od = collections.Counter(); od_e = collections.defaultdict(collections.Counter); od_d = collections.Counter()
    for f in ("va_od_main_JT00_2024.csv.gz", "va_od_aux_JT00_2024.csv.gz"):
        with gzip.open(os.path.join(RAW, "lodes24", f), "rt") as fh:
            for r in csv.DictReader(fh):
                if r["w_geocode"] not in home:
                    continue
                hg, n = r["h_geocode"], int(r["S000"])
                where = ("in the league" if hg in home else "elsewhere in Norfolk" if hg[:5] == "51710"
                         else "elsewhere in Hampton Roads" if hg[:5] in HR else "farther")
                od[where] += n
                for e in ("SE01", "SE02", "SE03"):
                    od_e[where][e] += int(r[e])
                if hg in LB:
                    d = GB.dist(cen, LB[hg]) / 1000
                    od_d["0-5 km" if d < 5 else "5-10 km" if d < 10 else "10-20 km" if d < 20 else "20+ km"] += n
    jobs = {
        "located_in_the_league": wac["C000"],
        "by_earnings": {"$1,250 a month or less": wac["CE01"], "$1,251-3,333": wac["CE02"], "more than $3,333": wac["CE03"]},
        "by_sector": {SECTORS[c]: wac[c] for c in sorted(SECTORS, key=lambda c: -wac[c]) if wac[c]},
        "where_their_holders_live": dict(od), "by_distance": dict(od_d),
        "earnings_by_where": {k: dict(v) for k, v in od_e.items()},
        "residents_working": rac["C000"],
        "residents_by_earnings": {"$1,250 a month or less": rac["CE01"], "$1,251-3,333": rac["CE02"], "more than $3,333": rac["CE03"]},
        "rent_a_single_earner_can_carry_at_30": {"$1,250 a month or less": 375, "$1,251-3,333": 1000},
        "income_a_month_todays_median_rent_needs": med_rent / 0.30,
    }

    # ---- owners and the city
    stock = trust["stock"]
    owners_rented = {}
    for k in ("apartments", "two_to_four"):
        owners_rented[k] = {"homes": stock[k]["homes"], "owner_types_share_of_homes": stock[k]["owner_types_share_of_homes"]}
    assessed = sum(stock[k]["assessed"] for k in stock)
    city = {"assessed_residential": assessed, "tax_a_year_residential": assessed * TAX,
            "a_service_district_per_10_cents": assessed * DISTRICT,
            "note": "Residential accounts only (the trust model's four kinds); shops, offices and institutions are left "
                    "out, so the district figure is a floor."}

    res = {"what": "Where the league's money goes: income, rent, owners' costs and cars; rent burden by income; jobs "
                   "located in it; who owns its rented buildings; the city's tax; and what renters hold.",
           "league": GB.GHENT, "ledger": ledger, "burden": burden, "pums": pums, "reach": reach, "equity": equity,
           "jobs": jobs, "owners_of_rented_buildings": owners_rented, "city": city,
           "weights": {"block_groups": wb, "tracts": wt}, "rules": __doc__}
    json.dump(res, open(os.path.join(OUT, f"ghent_income{tag}.json"), "w"), indent=1)

    L = ledger
    print(f"{GB.GHENT}: households {hh:,.0f} (renting {renters:,.0f}, owning {owners:,.0f}); HU 2020 {L['housing_units_2020']}")
    print(f"income ${income/1e6:,.1f}M (renters ${r_inc/1e6:,.1f}M, mean ${r_inc/renters:,.0f}; owners ${o_inc/1e6:,.1f}M, mean ${o_inc/owners:,.0f})")
    print(f"rent ${rent_m*12/1e6:,.1f}M ({rent_m*12/r_inc:.0%} of renters' income); owner costs ${own_m*12/1e6:,.1f}M "
          f"({own_m*12/o_inc:.0%}); cars {cars_own+cars_rent:,.0f} = ${(cars_own+cars_rent)*car/1e6:,.1f}M "
          f"(renters {cars_rent:,.0f} = {cars_rent*car/r_inc:.0%} of their income; owners {cars_own*car/o_inc:.0%})")
    print(f"housing+cars: renters {L['housing_and_cars_share_of_income']['renters']:.0%}, owners {L['housing_and_cars_share_of_income']['owners']:.0%}; "
          f"poverty {L['poverty_share']:.0%}; renters with no car {nocar_r:,.0f}")
    print(f"burdened 30%: {burden['all_burdened_30']:.0%}; 50%: {burden['all_severely_50']:.0%}; "
          f"under $35k are {burden['burdened_under_35k_share_of_burdened']:.0%} of the burdened")
    for b, v in by_band.items():
        print(f"   {b:>10}: {v['renters']:6.0f} renters, burdened {v['burdened_30'] if v['burdened_30'] is not None else 0:.0%}, 50%+ {v['severely_50'] or 0:.0%}")
    print("pums", {k: (round(v, 3) if isinstance(v, float) else v) for k, v in pums.items() if k != "note"})
    for k, v in reach.items():
        print(f"reach {k}: ${v['a_month']:,.0f} needs ${v['income_needed_at_30']:,.0f}; {v['share_of_renters_with_it']:.0%} of renters")
    print("equity", {k: (round(v, 3) if isinstance(v, float) else v) for k, v in equity.items() if k != "source"})
    print("jobs", {k: v for k, v in jobs.items()})
    print("owners", owners_rented)
    print("city", {k: v for k, v in city.items() if k != "note"})


if __name__ == "__main__":
    main()
