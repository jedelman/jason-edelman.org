"""Who the rearrangement pays: the region's money as a loop, and Unsprawled under three ways of holding the land.

Reads what fetch_flows.py writes to data/raw/flows/, the Unsprawled model's outputs (unsprawl-hr/unsprawl.json,
moves.json, needs.json, ledger.json) and the car study's fit (data/output/norfolk_cars.json). Writes
data/output/flows.json (off the site until there is a page for it).

1. The loop today. The seven cities' money in 2022 between four nodes: households, firms, government (federal, state,
   local) and the rest of the world. Measured: BEA personal income and earnings by industry, IRS income tax, USAspending
   federal awards by place of performance, Virginia's Auditor of Public Accounts (local taxes, state and federal aid),
   ACS rent and owner costs. Estimated, and marked so: household consumption (the nation's 2022 ratio of consumption to
   personal income applied here) and car spending (cars per household times what a household spends per car).

2. The ground given back. Norfolk's housing on each of the model's after-classes, from the assessor (one value per
   account; a condominium unit placed by its GPIN when it has no parcel of its own), with each account's owner reduced
   to a type. The frame's other cities are estimated from their owner-occupied value (ACS) and the share of their people
   the model moves.

3. Three ways to hold the land, Unsprawled, per household a year and in wealth once:
   - market: land stays private and nobody buys anyone out. What households save on cars is bid into the new city's
     rents and land (spatial equilibrium: households move until no place is better than another, so the saving goes to
     whoever owns the land). The ground given back falls to farmland prices.
   - buyout: land stays private; the public buys the ground given back at assessed value with 30-year bonds.
   - trust: every owner swaps their property for shares, at assessed value, in a trust that holds the land. Homes are
     charged at cost: running costs, a payment in lieu of tax, and a capped return on the value put in (the real
     30-year Treasury yield, the public's cost of capital). Shares keep their value against inflation. The car saving
     stays with the household because nobody can raise the charge.
   And one overlay for all three: the streets that go stop costing money, and what they cost could pay stewards for the
   green.

Every assumption is in ASSUME with its reason; change one there and rerun.

    python3 data/scripts/unsprawl_flows.py
"""
import io
import json
import math
import os
import re
import sys
import zipfile

import numpy as np
import openpyxl
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
DATA = os.path.normpath(os.path.join(HERE, ".."))
RAW = os.path.join(DATA, "raw", "flows")
SITE = os.path.join(DATA, "..", "unsprawl-hr")
# LAYOUT=five reruns everything on the five-floor layout (unsprawl.py rules 8 to 10: a fifth of the city's squares
# park) and writes data/output/flows_five.json; flows.json, which the loop figure reads, is not touched. What changes:
# the trust's ground is the built squares and the park squares together (the same ground as at four floors), and homes
# on squares that become park get the swap for their building's balance on the same falling schedule as ground given
# back. Their land is already bought in the fund's first step, and no farmland is left under a park. That rule is ours
# (Jason, 12-09, on ground given back: "Equity swaps are the move"); his to confirm for the parks.
FIVE = os.environ.get("LAYOUT") == "five"
OUT = os.path.join(DATA, "output", "flows_five.json" if FIVE else "flows.json")
YEAR = "2022"
CITIES = {"51550": "Chesapeake", "51650": "Hampton", "51700": "Newport News", "51710": "Norfolk",
          "51740": "Portsmouth", "51800": "Suffolk", "51810": "Virginia Beach"}
GOV_IDS = {"512550114563": "Chesapeake", "512650136056": "Hampton", "512700176784": "Newport News",
           "512710136057": "Norfolk", "512740194641": "Portsmouth", "512800176788": "Suffolk",
           "512810202751": "Virginia Beach"}
ACRE_KM2 = 0.004046856

ASSUME = {
    "capitalized": (1.0, "Share of the car saving bid into the new city's rents and land when land is private. Spatial"
                         " equilibrium (Alonso-Muth-Mills, Rosen-Roback) says all of it, if households can move and"
                         " the new city's land is fixed; 0.5 is shown beside it."),
    "running_cost_share": (0.40, "Running costs (management, upkeep, insurance, utilities the landlord pays) as a"
                                 " share of gross rent, for the net yield. Not measured here; 0.35 and 0.50 beside it."),
    "consumption_ratio": (None, "Household consumption as a share of personal income: the nation's 2022 ratio (BEA"
                                " PCE / personal income), applied to the seven cities. Filled in below."),
    "steward_overhead": (1.30, "A steward's cost to the city as a multiple of pay (benefits, tools). Not measured."),
    "bond_years": (30, "Term of the buyout bonds."),
    "term_years": (27.5, "Jason, 2026-12-09: \"Buildings are on a 27.5 year depreciation schedule so that should be our"
                   " transition period.\" The IRS recovery period for residential rental property (Publication 527)."),
    "term_start": (2027, "First year of the term, for dates. Not chosen by Jason."),
    "queue": ("first come", "Jason, 2026-12-09: \"Let's go first come first served - we know that's how it will work"
              " out anyway.\" Swaps come with moves, paced by new homes, from both grounds alike."),
    "fund_bond_years": (30, "Jason, 2026-12-09: a climate fund, \"bond capitalized - a generational fund to transition to a"
                        " sustainable city.\" Bonds are issued as swaps come in, through the end of the term, and each"
                        " runs 30 years, so the fund's ground charges are counted until the last bond is repaid."),
}


# ---------------------------------------------------------------- readers

def fred(series):
    d = pd.read_csv(os.path.join(RAW, "fred", f"{series}.csv"))
    d.columns = ["date", "v"]
    d["date"] = pd.to_datetime(d.date)
    d["v"] = pd.to_numeric(d.v, errors="coerce")
    return d.dropna().set_index("date").v


def bea(table, cities=None):
    d = pd.read_csv(os.path.join(RAW, "bea", f"{table}_VA.csv"), dtype=str, encoding="latin-1")
    d["GeoFIPS"] = d.GeoFIPS.str.strip().str.strip('"').str.strip()
    d = d[d.GeoFIPS.isin(cities or CITIES)]
    d["v"] = pd.to_numeric(d[YEAR], errors="coerce") * 1000          # thousands of dollars
    d["LineCode"] = pd.to_numeric(d.LineCode, errors="coerce")
    return d


def bea_sum(d, line):
    r = d[d.LineCode == line]
    return float(r.v.sum()), int(r.v.isna().sum())


def acs():
    out = {}
    for f in sorted(os.listdir(os.path.join(RAW, "acs"))):
        d = pd.read_csv(os.path.join(RAW, "acs", f), sep="|", dtype=str)
        for _, r in d.iterrows():
            g = r.GEO_ID[-5:] if r.GEO_ID.startswith("0500000US") else ("US" if r.GEO_ID == "0100000US" else "metro")
            for c, v in r.items():
                if c != "GEO_ID" and "_E" in c:
                    out.setdefault(g, {})[c] = float(v)
    return out


def apa():
    wb = openpyxl.load_workbook(os.path.join(RAW, "apa22.xlsx"), read_only=True, data_only=True)
    out = {}
    for sheet in ("Exhibit B - City", "Exhibit B1 - City", "Exhibit C4 - City", "Exhibit C7 - City"):
        rows = list(wb[sheet].iter_rows(values_only=True))
        hi = next(i for i, r in enumerate(rows[:12]) if r and any(isinstance(c, str) and "Locality" in c for c in r))
        hdr = [re.sub(r"\s+", " ", str(c or "")).strip() for c in rows[hi]]
        for r in rows[hi + 1:]:
            if r and any(isinstance(c, str) and c.strip() in CITIES.values() for c in r):
                city = next(c.strip() for c in r if isinstance(c, str) and c.strip() in CITIES.values())
                seen = {}
                for h, c in zip(hdr, r):
                    if h and isinstance(c, (int, float)):
                        k = h if h not in seen else f"{h} ({sheet[8:10].strip()} {seen[h] + 1})"
                        seen[h] = seen.get(h, 0) + 1
                        out.setdefault(city, {})[f"{sheet}: {k}"] = float(c)
    return out


def govfin():
    v = {}
    for line in open(os.path.join(RAW, "govunit22.txt"), encoding="latin-1"):
        if line[:12] in GOV_IDS:
            v[line[12:15]] = v.get(line[12:15], 0.0) + float(line[15:27]) * 1000
    return v


def cbp():
    with zipfile.ZipFile(os.path.join(RAW, "cbp22co.zip")) as z:
        d = pd.read_csv(z.open(z.namelist()[0]), dtype=str, usecols=["fipstate", "fipscty", "naics", "emp", "ap"])
    d["emp"] = pd.to_numeric(d.emp, errors="coerce").fillna(0)
    d["ap"] = pd.to_numeric(d.ap, errors="coerce").fillna(0) * 1000
    d["fips"] = d.fipstate + d.fipscty
    return d


# ---------------------------------------------------------------- 1. the loop today

def loop_today(A, P, G, cons_ratio):
    c4, c5 = bea("CAINC4"), bea("CAINC5N")
    pi = bea_sum(c4, 10)[0]
    earn_pow = bea_sum(c4, 35)[0]
    social = bea_sum(c4, 36)[0]
    resid = bea_sum(c4, 42)[0]
    dir_ = bea_sum(c4, 46)[0]
    transfers = bea_sum(c4, 47)[0]
    fed_civ, fed_mil, sl = bea_sum(c5, 2001)[0], bea_sum(c5, 2002)[0], bea_sum(c5, 2010)[0]
    food = bea_sum(c5, 1802)
    private = earn_pow - fed_civ - fed_mil - sl
    irs = pd.read_csv(os.path.join(RAW, "irs22.csv"), dtype=str, encoding="latin-1")
    irs = irs[(irs.STATEFIPS == "51") & ((irs.STATEFIPS + irs.COUNTYFIPS.str.zfill(3)).isin(CITIES))]
    fed_income_tax = float(pd.to_numeric(irs.A10300).sum()) * 1000
    usa = {k: sum(r.get("aggregated_amount") or 0 for r in json.load(open(os.path.join(RAW, f"usa_{k}.json")))["results"])
           for k in ("contracts", "grants", "direct", "loans")}
    s = lambda key: sum(A[c].get(key, 0) for c in A)
    real_prop = s("Exhibit B - City: Real Property")
    pp_general = s("Exhibit B - City: Personal Property - General")
    local_rev = s("Exhibit B - City: Total Local Revenue")
    from_state = s("Exhibit B1 - City: Total from the Commonwealth")
    from_fed = s("Exhibit B1 - City: Total from the Federal Government")
    rent = sum(P[f].get("B25065_E001", 0) for f in CITIES) * 12
    owner_costs = sum(P[f].get("B25089_E001", 0) for f in CITIES) * 12
    consumption = pi * cons_ratio
    return {
        "personal_income": pi,
        "flows": [
            # [from, to, dollars a year, label, measured?]
            ["firms", "households", private + resid, "private pay to residents (earnings less those paid to people"
                                                     " living outside the seven cities)", True],
            ["firms", "world", -resid, "pay to people living outside the seven cities", True],
            ["federal", "households", fed_civ + fed_mil, "federal civilian and military pay", True],
            ["state_local", "households", sl, "state and local government pay", True],
            ["federal", "households", transfers, "transfers: Social Security, Medicare, Medicaid, veterans' and"
                                                 " other benefits (BEA counts Medicaid here, though the state runs it)",
             True],
            ["world", "households", dir_, "dividends, interest and rent received", True],
            ["households", "federal", fed_income_tax, "federal income tax (IRS total tax liability)", True],
            ["households", "federal", social, "social insurance contributions (employer and employee)", True],
            ["households", "state_local", real_prop + pp_general, "local property taxes, homes and businesses,"
                                                                   " the car tax included", True],
            ["federal", "firms", usa["contracts"], "federal contracts performed here", True],
            ["federal", "state_local", from_fed, "federal aid to the seven cities", True],
            ["state", "state_local", from_state, "state aid to the seven cities", True],
            ["households", "firms", consumption, "household spending (estimated)", False],
            ["households", "landlords", rent, "rent, utilities included (ACS gross rent; part of household spending)",
             True],
            ["households", "lenders_etc", owner_costs, "owners' costs: mortgage, tax, insurance, utilities (ACS; part"
                                                       " of household spending, and the mortgage's principal is saving)",
             True],
        ],
        "parts": {"earnings_place_of_work": earn_pow, "private_earnings": private, "federal_civilian": fed_civ,
                  "military": fed_mil, "state_local_pay": sl, "residence_adjustment": resid,
                  "dividends_interest_rent": dir_, "transfers": transfers, "social_insurance": social,
                  "fed_income_tax": fed_income_tax, "fed_contracts": usa["contracts"], "fed_direct": usa["direct"],
                  "fed_grants": usa["grants"], "real_property_tax": real_prop, "personal_property_tax": pp_general,
                  "local_revenue": local_rev, "state_aid": from_state, "federal_aid": from_fed,
                  "food_services_earnings": food[0], "food_services_suppressed_cities": food[1],
                  "rent": rent, "owner_costs": owner_costs, "consumption_est": consumption,
                  "govfin_taxes": sum(v for k, v in G.items() if k.startswith("T")),
                  "govfin_property_T01": G.get("T01", 0.0)},
    }


# ---------------------------------------------------------------- 2. the ground given back (Norfolk, measured)

HOME_KIND = {"Single Family - Detached": "house", "Single Family - Attached": "house", "Duplex": "2-4",
             "Triplex": "2-4", "Fourplex": "2-4", "Condominium": "condo", "Apartment": "apartment"}


def norfolk_ground():
    import twin
    import unsprawl_ledger as L
    pg = json.load(open(L.FIVE_IN if FIVE else L.PAGE_IN))
    ny, nx, C, cls = pg["ny"], pg["nx"], pg["cell_km"], pg["classes"]
    c1 = L.unpack(pg["five" if FIVE else "after"]["classes"], np.uint8, (ny, nx))
    X0, YT = -twin.W_KM / 2, twin.H_KM / 2
    after = {"residential": "city", "mixed": "city", "given back": "orchard", "marsh": "marsh", "park": "park"}
    a_all = pd.read_csv(os.path.join(RAW, "owners.csv"), dtype=str)
    a = a_all[a_all.property_use.isin(HOME_KIND)].copy()
    for c in ("current_total_value", "current_land_value", "commercial_building_area"):
        a[c] = pd.to_numeric(a[c], errors="coerce").fillna(0)
    # one value per account; building area summed over the account's cards
    acct = a.groupby("lrsn").agg(gpin=("gpin", "first"), use=("property_use", "first"),
                                 code=("property_class_description", "first"), own=("owner_type", "first"),
                                 value=("current_total_value", "first"), land=("current_land_value", "first"),
                                 area=("commercial_building_area", "sum")).reset_index()
    acct["kind"] = acct.use.map(HOME_KIND)
    lo = acct.code.str[:3].map({"401": 5, "402": 5, "403": 12, "404": 12}).fillna(49)
    acct["units"] = np.select([acct.kind == "apartment", acct.use == "Duplex", acct.use == "Triplex",
                               acct.use == "Fourplex"],
                              [np.maximum(lo, (acct.area / 1000).round()), 2, 3, 4], 1)
    where_l, where_g = {}, {}
    for ft, q in L.geoms("parcels", twin.FRAMES["hr"]):
        c = q.centroid
        j, i = int((c.x - X0) // C), int((YT - c.y) // C)
        if 0 <= i < ny and 0 <= j < nx:
            k = after.get(cls[int(c1[i, j])], "unchanged")
            where_l[str(ft["properties"].get("LRSN"))] = k
            where_g.setdefault(str(ft["properties"].get("GPIN")), k)
    acct["after"] = [where_l.get(l) or where_g.get(g) for l, g in zip(acct.lrsn, acct.gpin)]
    placed = acct[acct.after.notna()]
    tot = lambda d: {"accounts": int(len(d)), "units": int(d.units.sum()), "value": float(d.value.sum()),
                     "land": float(d.land.sum())}
    out = {"all": tot(acct), "placed": tot(placed), "by_after": {}, "by_after_owner": {}, "by_after_kind_owner": {}}
    for k, d in placed.groupby("after"):
        out["by_after"][k] = tot(d)
        out["by_after_owner"][k] = {o: tot(e) for o, e in d.groupby("own")}
        out["by_after_kind_owner"][k] = {f"{kk}|{o}": tot(e) for (kk, o), e in d.groupby(["kind", "own"])}
    # value per rental unit, for the net yield: apartments and 2-4 unit buildings
    rent_d = placed[placed.kind.isin(["apartment", "2-4"])]
    out["rental_value_per_unit"] = {kk: float(e.value.sum() / e.units.sum()) for kk, e in rent_d.groupby("kind")}
    out["rental_value_per_unit"]["all"] = float(rent_d.value.sum() / rent_d.units.sum())
    out["owners_top"] = json.load(open(os.path.join(RAW, "owners_top.json")))
    out["_accounts"] = placed[["lrsn", "after", "units", "kind", "own"]].copy()
    # every account's land value (all uses) by after-class: who else holds the new city's ground
    al = a_all.assign(land=pd.to_numeric(a_all.current_land_value, errors="coerce").fillna(0))
    al = al.groupby("lrsn").agg(gpin=("gpin", "first"), use=("property_use", "first"), land=("land", "first"))
    al["after"] = [where_l.get(l) or where_g.get(g) for l, g in zip(al.index, al.gpin)]
    al["group"] = np.where(al.use.isin(HOME_KIND), "homes", np.where(al.use == "Commercial", "commercial",
                           np.where(al.use == "Vacant Land", "vacant", "other")))
    out["land_by_after_use"] = {k: {g: float(e.land.sum()) for g, e in d.groupby("group")}
                                for k, d in al[al.after.notna()].groupby("after")}
    return out


# ---------------------------------------------------------------- house prices and their risk

def house_risk():
    h = fred("ATNHPIUS47260Q")
    cpi = fred("CPIAUCSL").resample("QS").mean()
    real = (h / cpi.reindex(h.index)).dropna()
    out = {}
    for lab, s in (("nominal", h), ("real", real)):
        dd = s / s.cummax() - 1
        trough = dd.idxmin()
        peak = s[:trough].idxmax()
        after = s[trough:]
        rec = after[after >= s[peak]]
        yrs = (s.index[-1] - s.index[0]).days / 365.25
        out[lab] = {"growth_a_year": float((s.iloc[-1] / s.iloc[0]) ** (1 / yrs) - 1),
                    "since": str(s.index[0].date()), "to": str(s.index[-1].date()),
                    "worst_fall": float(dd.min()), "peak": str(peak.date()), "trough": str(trough.date()),
                    "back_to_peak": str(rec.index[0].date()) if len(rec) else None,
                    "now_vs_peak": float(s.iloc[-1] / s[peak] - 1)}
    nom_fall = out["nominal"]["worst_fall"]
    out["equity_lost_in_worst_fall"] = {f"{d}% down": float(min(1.0, -nom_fall / (d / 100))) for d in (10, 20, 35)}
    return out


# ---------------------------------------------------------------- main

def main():
    P, A, G = acs(), apa(), govfin()
    nat = {s: float(fred(s).loc[YEAR].iloc[0]) for s in
           ("DPMBRC1A027NBEA", "DMOTRC1A027NBEA", "DMFLRC1A027NBEA", "DMVSRC1A027NBEA", "DTINRC1A027NBEA")}
    cons_ratio = consumption_ratio()
    ASSUME["consumption_ratio"] = (cons_ratio, ASSUME["consumption_ratio"][1])

    loop = loop_today(A, P, G, cons_ratio)

    # ---- the household dollar: local jobs and pay per dollar, nation-wide (CBP 2022 / BEA PCE 2022)
    cb = cbp()
    nat_cbp = cb.groupby("naics")[["emp", "ap"]].sum()
    car_naics = ["441///", "447///", "8111//", "5321//", "812930"]
    car_pce = sum(nat[s] for s in ("DMOTRC1A027NBEA", "DMFLRC1A027NBEA", "DMVSRC1A027NBEA",
                                   "DTINRC1A027NBEA")) * 1e9
    meals_pce = nat["DPMBRC1A027NBEA"] * 1e9
    dollar = {
        "eating_out": {"jobs_per_million": float(nat_cbp.loc["722///", "emp"] / meals_pce * 1e6),
                       "pay_per_dollar": float(nat_cbp.loc["722///", "ap"] / meals_pce),
                       "pay_per_job": float(nat_cbp.loc["722///", "ap"] / nat_cbp.loc["722///", "emp"])},
        "cars": {"jobs_per_million": float(nat_cbp.loc[car_naics, "emp"].sum() / car_pce * 1e6),
                 "pay_per_dollar": float(nat_cbp.loc[car_naics, "ap"].sum() / car_pce),
                 "pay_per_job": float(nat_cbp.loc[car_naics, "ap"].sum() / nat_cbp.loc[car_naics, "emp"].sum())},
    }
    loc = cb[cb.fips.isin(CITIES)].groupby("naics")[["emp", "ap"]].sum()
    steward_pay = float(loc.loc["561730", "ap"] / loc.loc["561730", "emp"]) if "561730" in loc.index else None

    # ---- households: seven cities and the model's frame
    moves = json.load(open(os.path.join(SITE, "moves.json")))
    if FIVE:    # where people end up. Who stays is left as at four floors: the region loop uses it for the ground
                # given back, which is the same ground
        m5 = json.load(open(os.path.join(DATA, "output", "moves_five.json")))
        assert m5["cities"] == moves["cities"]
        moves["people_after"] = m5["people_after"]
    share = {c: v["share"] for c, v in moves["frame_share"].items()}
    stay = {c: s / p for c, s, p in zip(moves["cities"], moves["stays"], moves["people_today"]) if p}
    hh = {}
    for f, c in CITIES.items():
        x = P[f]
        hh[c] = {"households": x["B25003_E001"], "owners": x["B25003_E002"], "renters": x["B25003_E003"],
                 "owner_value": x["B25082_E001"], "rent": x["B25065_E001"] * 12, "owner_costs": x["B25089_E001"] * 12,
                 "owners_with_mortgage": x["B25081_E002"],
                 "cars_owner": sum(k * x[f"B25044_E{i:03d}"] for k, i in zip(range(6), range(3, 9))),
                 "cars_renter": sum(k * x[f"B25044_E{i:03d}"] for k, i in zip(range(6), range(10, 16))),
                 "renters_burdened_30": sum(x[f"B25070_E{i:03d}"] for i in range(7, 11)),
                 "renters_burdened_50": x["B25070_E010"], "renters_rent_computed": x["B25070_E001"] - x["B25070_E011"],
                 "frame_share": share[c], "move_share": 1 - stay.get(c, 0.0)}
    seven = {k: sum(h[k] for h in hh.values()) for k in hh["Norfolk"] if k not in ("frame_share", "move_share")}
    frame = {k: sum(h[k] * h["frame_share"] for h in hh.values()) for k in seven}

    # ---- cars: the car study's two slopes applied to Unsprawled's density and reach
    lev = json.load(open(os.path.join(DATA, "output", "norfolk_cars.json")))["norfolk_block_groups"]["levers"]
    acf = json.load(open(os.path.join(DATA, "output", "norfolk_cars.json")))["a_car_fewer"]["one_car"]
    U = json.load(open(os.path.join(DATA, "output", "unsprawl.json")))
    needs = json.load(open(os.path.join(SITE, "needs.json")))["states"]
    if FIVE:
        s5 = json.load(open(os.path.join(DATA, "output", "unsprawl_five.json")))["stats"]
        assert s5["given_back_km2"] == U["given_back_km2"]
        U = dict(U, lived_km2_after=s5["lived_km2_after"])          # the city's ground, parks included
        needs = dict(needs, unsprawled=json.load(open(os.path.join(DATA, "output", "needs_five.json")))["states"]["five"])
    b_d, b_t = lev["density"]["cars_per_hh_per_log"], lev["transit"]["cars_per_hh_per_log"]
    ld = math.log(U["lived_km2_today"] / U["lived_km2_after"])
    lt = math.log(needs["unsprawled"]["jobs45_median"] / needs["today"]["jobs45_median"])
    cars_fewer = b_d["b"] * ld + b_t["b"] * lt
    cars_fewer_ci = [b_d["ci90"][0] * ld + b_t["ci90"][0] * lt, b_d["ci90"][1] * ld + b_t["ci90"][1] * lt]
    per_car = acf["dollars_cex"]
    car_saving = -cars_fewer * per_car
    cars = {"fewer_per_household": cars_fewer, "ci90": cars_fewer_ci, "dollars_per_car": per_car,
            "saving_per_household": car_saving, "log_density": ld, "log_jobs45": lt,
            "cars_today_seven": seven["cars_owner"] + seven["cars_renter"],
            "car_spending_seven_est": (seven["cars_owner"] + seven["cars_renter"]) * per_car,
            "saving_frame": car_saving * frame["households"],
            "saving_seven": car_saving * seven["households"],
            "note": "Unsprawled's density is 13 times today's and far past anything in the Norfolk sample the slopes"
                    " come from (2 to 8 homes an acre), so this is an extrapolation."}
    car_pay_lost = cars["saving_frame"] * dollar["cars"]["pay_per_dollar"]
    eat_pay_gained = cars["saving_frame"] * dollar["eating_out"]["pay_per_dollar"]
    cars["local_pay_lost"] = car_pay_lost
    cars["jobs_lost"] = car_pay_lost / dollar["cars"]["pay_per_job"]
    cars["local_pay_if_spent_like_eating_out"] = eat_pay_gained
    cars["jobs_if_spent_like_eating_out"] = eat_pay_gained / dollar["eating_out"]["pay_per_job"]

    # ---- Norfolk's ground and its value
    nf = norfolk_ground()
    ba = nf["by_after"]
    park = ba.get("park", {"accounts": 0, "units": 0, "value": 0.0, "land": 0.0})   # homes on squares that become park
    given = {k: sum(ba.get(a, {}).get(k, 0) for a in ("orchard", "marsh")) for k in ("units", "value", "land")}
    nf["given_back"] = given
    nf["given_back_share_value"] = given["value"] / nf["placed"]["value"]
    nf["given_back_share_units"] = given["units"] / nf["placed"]["units"]
    def owner_share(after_keys, kinds=None):
        tot, by = 0.0, {}
        for a in after_keys:
            for ko, t in nf["by_after_kind_owner"].get(a, {}).items():
                kind, own = ko.split("|")
                if kinds and kind not in kinds:
                    continue
                by[own] = by.get(own, 0) + t["value"]
                tot += t["value"]
        return {o: v / tot for o, v in by.items()}, tot
    nf["entity_share_value"] = {"city": owner_share(["city"])[0].get("entity", 0),
                                "given_back": owner_share(["orchard", "marsh"])[0].get("entity", 0)}
    def units_of(after_keys, kinds, owners):
        return sum(t["units"] for a in after_keys for ko, t in nf["by_after_kind_owner"].get(a, {}).items()
                   if ko.split("|")[0] in kinds and ko.split("|")[1] in owners)
    small = ["individual", "trust"]
    nf["rental_units_given_back_share"] = {
        "small_landlords_2_4": units_of(["orchard", "marsh"], ["2-4"], small)
        / max(1, units_of(["orchard", "marsh", "city", "unchanged"], ["2-4"], small)),
        "entity_apartments": units_of(["orchard", "marsh"], ["apartment"], ["entity"])
        / max(1, units_of(["orchard", "marsh", "city", "unchanged"], ["apartment"], ["entity"])),
    }
    # the frame's owner-occupied value on ground given back (ACS, self-reported values, 2019-2023)
    owner_value_moving = sum(h["owner_value"] * h["frame_share"] * h["move_share"] for h in hh.values())

    # ---- yields: market and trust
    norfolk_rent_per_renter = hh["Norfolk"]["rent"] / hh["Norfolk"]["renters"]
    v_unit = nf["rental_value_per_unit"]["all"]
    gross_yield = norfolk_rent_per_renter / v_unit
    run = ASSUME["capitalized"][0], ASSUME["running_cost_share"][0]
    net_yield = {s: gross_yield * (1 - s) for s in (0.35, run[1], 0.50)}
    y = net_yield[run[1]]
    tips = fred("DFII30")
    d_real = float(tips.iloc[-60:].mean()) / 100           # the public's real cost of capital, recent average
    t30 = fred("DGS30")
    t30_now = float(t30.iloc[-60:].mean()) / 100
    risk = house_risk()
    g_real = risk["real"]["growth_a_year"]

    # ---- the three ways to hold the land, Norfolk measured, after the move (steady state)
    # Three things move when the city does. Buildings on ground given back are left (a loss in every path; how big
    # depends on how fast the move goes, so it is reported apart, with the buildings' ages). Location rent moves: the
    # land value of the ground given back reappears on the new city's ground. And the car saving is new rent the new
    # city's land can charge, when land is private. Who holds the land decides who gets the last two.
    theta = ASSUME["capitalized"][0]
    farmland_acre = farmland_virginia()
    ledger = json.load(open(os.path.join(DATA, "output", "ledger_five.json") if FIVE
                            else os.path.join(SITE, "ledger.json")))
    km2 = np.array(ledger["km2"])                                     # surfaces x [streets, blocks, orchard, marsh, unchanged]
    given_km2 = float(km2[:, 2].sum() + km2[:, 3].sum())
    farmland_norfolk = given_km2 / ACRE_KM2 * farmland_acre
    hh_n = hh["Norfolk"]["households"]
    hh_after_n = hh_n * moves["people_after"][moves["cities"].index("Norfolk")] \
        / moves["people_today"][moves["cities"].index("Norfolk")]
    windfall_per_hh = theta * car_saving / y                          # the car saving, capitalized at the net yield
    windfall_n = windfall_per_hh * hh_after_n
    gb_land = given["land"] - farmland_norfolk                        # location rent that moves to the new city
    gb_build = given["value"] - given["land"]                         # buildings left behind
    city_units = ba["city"]["units"] + park["units"]                  # homes on the new city's ground, parks included
    gb_units = given["units"]
    bonds = ASSUME["bond_years"][0]
    t30 = fred("DGS30")
    t30_now = float(t30.iloc[-60:].mean()) / 100
    annuity = t30_now / (1 - (1 + t30_now) ** -bonds)
    pv = lambda a_year: a_year / y                                    # a yearly sum as wealth, at the net yield
    car_pv = pv(car_saving)
    capped_pv = pv((y - d_real) * v_unit)                             # a renter's charge at cost vs market rent
    # the cap is a dial: at the public's cost of capital (above) renters gain what landlords give up; at the market's
    # net yield nobody gives anything up and renters keep only the car saving
    buyout_land_per_hh = gb_land / hh_n                               # land only: buildings are gone either way
    buyout_all_per_hh = given["value"] / hh_n                         # land and buildings, if bought at once
    lc = dict(nf["land_by_after_use"]["city"])
    for g_, v_ in nf["land_by_after_use"].get("park", {}).items():   # the trust buys the park squares' land too
        lc[g_] = lc.get(g_, 0) + v_
    homes_share_city_land = lc.get("homes", 0) / sum(lc.values())
    gain_city_per_unit = (gb_land + windfall_n) * homes_share_city_land / city_units
    land_gb_per_unit = gb_land / gb_units
    classes = {
        "norfolk": {"households": hh_n, "households_after": hh_after_n, "homes_given_back": gb_units,
                    "homes_on_new_city_ground": city_units, "land_given_back_less_farmland": gb_land,
                    "buildings_given_back": gb_build, "windfall": windfall_n, "farmland": farmland_norfolk},
        "market": {"to_new_city_ground": gb_land + windfall_n, "from_ground_given_back": -gb_land,
                   "how": "location rent and the car saving go to whoever holds the new city's ground"},
        "buyout": {"to_new_city_ground": gb_land + windfall_n, "taxpayers": -gb_land,
                   "how": "the public pays for the ground given back; the new city's ground still takes the rent"},
        "trust": {"to_new_city_ground": 0.0, "to_residents": windfall_n,
                  "how": "the rent stays in the trust and is not charged; residents keep the car saving"},
    }
    paths = {
        "renter": {"market": 0.0, "buyout": -buyout_land_per_hh, "trust": car_pv + capped_pv},
        "owner_given_back": {"market": -land_gb_per_unit, "buyout": -buyout_land_per_hh, "trust": car_pv},
        "owner_new_city": {"market": gain_city_per_unit, "buyout": gain_city_per_unit - buyout_land_per_hh,
                           "trust": car_pv},
        "landlord_given_back_unit": {"market": -land_gb_per_unit, "buyout": 0.0, "trust": -capped_pv},
        "landlord_new_city_unit": {"market": gain_city_per_unit, "buyout": gain_city_per_unit, "trust": -capped_pv},
    }
    paths_at_market_yield = {k: {**v, "trust": (car_pv if k.startswith(("renter", "owner")) else 0.0)}
                             for k, v in paths.items()}
    paths_note = ("Wealth, per household or rental unit, Norfolk, after the move. A yearly sum counts as wealth at the"
                  " net rental yield. Market: owners whose ground is given back lose its land value; the new city's"
                  " ground takes it and the car saving, and renters and buyers pass their car saving on in rent and"
                  " price. Buyout: the public buys the ground given back at its land value (the buildings are left in"
                  " every path), paid by the city's households alike. Trust: everyone keeps the land's value as"
                  " shares; residents keep the car saving; the charge at cost carries the public's cost of capital"
                  " instead of the market's yield, a transfer from those who own rental homes to those who rent them.")
    # the buildings left behind, and how old they are
    yb = pd.read_csv(os.path.join(DATA, "raw", "assessments.csv"), dtype=str,
                     usecols=["lrsn", "improvement_year_built"]).dropna()
    yb["y"] = pd.to_numeric(yb.improvement_year_built, errors="coerce")
    yb = yb[(yb.y > 1700) & (yb.y <= 2026)].groupby("lrsn").y.min()
    nf_acct = nf.pop("_accounts")
    nf_acct["year"] = nf_acct.lrsn.map(yb)
    gbm = nf_acct[nf_acct.after.isin(["orchard", "marsh"]) & nf_acct.year.notna()]
    w = gbm.units.values
    order = np.argsort(gbm.year.values)
    cum = np.cumsum(w[order]) / w.sum()
    yr = gbm.year.values[order]
    buildings = {"value": gb_build, "share_of_housing_value": gb_build / nf["placed"]["value"],
                 "median_year_built_by_home": float(yr[np.searchsorted(cum, 0.5)]),
                 "quartiles_year_built": [float(yr[np.searchsorted(cum, q)]) for q in (0.25, 0.75)],
                 "share_before_1960": float(w[gbm.year.values < 1960].sum() / w.sum()),
                 "buyout_all_per_household": buyout_all_per_hh,
                 "buyout_all_a_year_per_household": given["value"] * annuity / hh_n}

    # ---- trusteeship (Jason, 2026-12-09): owners keep their property for one 27.5-year term, then it passes to the
    # trust. Land and buildings split on the line the tax code draws: buildings wear out and are recovered over the
    # term; land doesn't (Publication 527: "land generally doesn't wear out, become obsolete, or get used up"). The best
    # land goes into trust first, bought now. Leaving early is rewarded; nothing is paid for what the water takes.
    T = ASSUME["term_years"][0]
    t0 = ASSUME["term_start"][0]
    rev = lambda r: (1 + r) ** -T                                    # what the years after the term are worth today
    city_land_all = sum(lc.values())                                 # every use on the new city's ground
    city_build_homes = ba["city"]["value"] - ba["city"]["land"]
    after_market = city_land_all + gb_land + windfall_n               # the same land after the move, if private
    land_bonds_year = city_land_all * annuity
    acre_share = {a: float(km2[:, i].sum()) / given_km2 for a, i in (("orchard", 2), ("marsh", 3))}
    def ground(a):
        g = ba[a]; F = farmland_norfolk * acre_share[a]
        return {"units": g["units"], "value": g["value"], "land": g["land"], "building": g["value"] - g["land"],
                "farmland": F}
    gr = {a: ground(a) for a in ("orchard", "marsh")}
    if FIVE:    # a home on a square that becomes park: its land is bought with the new city's, so the swap is for the
                # building's balance alone, and nothing is left as farmland
        pb = park["value"] - park["land"]
        gr["park"] = {"units": park["units"], "value": pb, "land": 0.0, "building": pb, "farmland": 0.0,
                      "assessed_value": park["value"], "assessed_land": park["land"]}
    # an owner on ground given back, rents holding: stay the whole term (then the land goes back at farmland value)
    # against leaving in year one for trust shares. Two offers: what hasn't worn out (the building's balance) plus
    # farmland; or that plus the land's location value on the same falling schedule (a swap: that value reappears
    # on the new city's ground, which the trust holds).
    stay = lambda g: (1 - rev(y)) * g["value"] + rev(y) * g["farmland"]
    leave_balance = lambda g: g["building"] + g["farmland"]
    leave_swap = lambda g: g["value"]
    # what the offers cost the trust if owners leave evenly over the term, at the public's real rate
    ts = np.linspace(0, T, 2751)[:-1] + T / 5500
    w_even = np.exp(-d_real * ts) / len(ts)                           # 1/T of the stock a year, discounted
    falling = float((w_even * (1 - ts / T)).sum())                    # PV factor of a balance falling to zero
    flat = float(w_even.sum())
    def cost(g, swap):
        moving = (g["value"] - g["farmland"]) if swap else g["building"]
        return moving * falling + g["farmland"] * flat
    # trustees' buildings, paid like a regulated utility: depreciation plus a capped return on the balance left
    def utility_pv(r_allowed, r_disc):
        tt = np.linspace(0, T, 2751)[:-1] + T / 5500
        flow = (1 / T + r_allowed * (1 - tt / T)) * (T / len(tt))
        return float((flow * np.exp(-r_disc * tt)).sum())
    levelized = lambda r: r / (1 - (1 + r) ** -T)                     # the same building paid off as an annuity
    sh = nf["land_by_after_use"]
    land_share_all = nf["placed"]["land"] / nf["placed"]["value"]
    trustee = {
        "term_years": T, "ends": t0 + T,
        "reversion_value_share": {"market_net_yield": rev(y), "public_real_rate": rev(d_real)},
        "new_city_land_today": city_land_all, "new_city_land_homes_today": lc.get("homes", 0),
        "new_city_land_after_move_if_private": after_market,
        "new_city_land_bonds_a_year": land_bonds_year,
        "new_city_land_bonds_per_household_after": land_bonds_year / hh_after_n,
        "new_city_home_buildings": city_build_homes,
        "depreciation_given_back_a_year": gb_build / T,
        "homes_moved_a_year": (gb_units + park["units"]) / T,          # park squares' homes move too (five floors)
        "depreciation_per_home_moved": gb_build / gb_units,
        "ground": gr,
        "stay_vs_leave_share_of_value": {a: {"stay": stay(g) / g["value"], "leave_balance": leave_balance(g) / g["value"],
                                             "leave_swap": 1.0} for a, g in gr.items()},
        "offer_cost_even_pace": {a: {"balance": cost(g, False), "swap": cost(g, True)} for a, g in gr.items()},
        "location_value_captured": gb_land,
        "utility_pv_share": {"cap_market": utility_pv(y, y), "cap_public": utility_pv(d_real, y)},
        "rent_capital_charge_share_of_value": {
            "market_perpetual": y,
            "trustee_levelized_new_city": levelized(y) * (1 - land_share_all) + annuity * land_share_all,
            "trustee_first_year_straight_line_new_city": (1 / T + y) * (1 - land_share_all) + annuity * land_share_all,
            "land_share_of_value": land_share_all},
        "car_saving_share_of_value": car_saving / v_unit,
    }

    # ---- the climate fund (Jason, 2026-12-09): "Equity swaps are the move. I would consider this a climate fund, and it
    # can be bond capitalized - a generational fund to transition to a sustainable city. The window can close by fund
    # allocation - it's not going to last forever. Trustee charges should be amortized but only if it's an equity swap."
    # Uses: the new city's land first, then equity swaps everywhere on ground given back, below the 2100 line too
    # (building balance and location value on the same falling schedule, plus farmland). Source: a ground charge on the
    # trust's ground, the land rent the market would charge there less the car saving, which residents keep.
    swaps = {a: cost(g, True) for a, g in gr.items()}
    need = city_land_all + sum(swaps.values())
    H = T + ASSUME["fund_bond_years"][0]                              # last bond issued at the term's end, repaid 30 years on
    tt = np.linspace(0, H, 6001)[:-1] + H / 12000
    dt = H / len(tt)
    ramp = np.minimum(tt / T, 1.0)
    disc = np.exp(-d_real * tt)
    rent_mkt = (city_land_all + gb_land * ramp) * y                   # market land rent on the trust's ground, no car saving
    on_trust_today = city_units
    on_trust_after = hh_after_n - ba["unchanged"]["units"]
    hh_trust = on_trust_today + (on_trust_after - on_trust_today) * ramp
    capacity = float((rent_mkt * disc).sum() * dt)                    # what charging market land rent would carry
    hh_years_pv = float((hh_trust * disc).sum() * dt)
    charge = need / hh_years_pv                                       # level real charge per household that repays the fund
    mkt_rent_after_hh = (city_land_all + gb_land) * y / on_trust_after
    # the window: swaps come in evenly over the term; if the fund were smaller than the need, when would it run out?
    ts2 = np.linspace(0, T, 2751)[:-1] + T / 5500
    per_year = sum(((g["value"] - g["farmland"]) * (1 - ts2 / T) + g["farmland"]) * np.exp(-d_real * ts2) / len(ts2)
                   for g in gr.values())
    cum = city_land_all + np.cumsum(per_year)
    window = {f"{int(fr * 100)}%": float(t0 + ts2[min(np.searchsorted(cum, fr * need), len(ts2) - 1)])
              for fr in (0.5, 0.75, 0.9)}
    # the queue: a swap happens when a household moves, and moves are paced by new homes (even homes a year). Either
    # first come, from both grounds alike, or the ground below the 2100 line first.
    units = {a: g["units"] for a, g in gr.items()}
    per_unit = {a: ((g["value"] - g["farmland"]) / g["units"], g["farmland"] / g["units"]) for a, g in gr.items()}
    def queue_cost(order):
        total_u = sum(units.values()); start = 0.0; c = 0.0
        for a in order:
            span = T * units[a] / total_u
            tq = np.linspace(start, start + span, 1001)[:-1] + span / 2000
            vf, f = per_unit[a]
            c += float(((vf * (1 - tq / T) + f) * np.exp(-d_real * tq)).sum() * units[a] / len(tq))
            start += span
        return c
    queue = {"first_come": sum(swaps.values()),
             "below_2100_line_first": queue_cost(["marsh", "orchard"] + (["park"] if FIVE else [])),
             "below_2100_line_done_by": t0 + T * units["marsh"] / sum(units.values())}
    fund = {
        "uses": {"new_city_land": city_land_all, "swaps": swaps, "total": need},
        **({"homes_on_park_squares": park["units"], "park_squares_assessed_land_in_new_city_land": park["land"]}
           if FIVE else {}),
        "horizon_years": H,
        "capacity_if_charging_market_land_rent": capacity,
        "market_land_take_with_car_saving": capacity + car_saving * hh_years_pv,
        "fund_share_of_market_take": need / (capacity + car_saving * hh_years_pv),
        "charge_per_household_a_year": charge,
        "market_land_rent_per_household_after": mkt_rent_after_hh,
        "car_saving_per_household": car_saving,
        "households_on_trust_ground": {"today": on_trust_today, "after": on_trust_after},
        "window_closes_if_fund_is_share_of_need": window,  # years
        "queue": queue,
        "everyone_at_once_full_value": city_land_all + sum(g["value"] for g in gr.values()),
        "amortized_trustee_charge_share_of_building": levelized(y),
        "note": "Present values at the public's real rate. Swaps come in evenly over the term. The charge is level in"
                " real terms and paid by every household on the trust's ground as they arrive.",
    }

    # ---- government
    pw = lambda key: sum(A[c].get(key, 0) for c in A)
    streets_spend = pw("Exhibit C4 - City: Maintenance of Highways, Streets, Bridges, and Sidewalks")
    state_pw_aid = pw("Exhibit C4 - City: Commonwealth Categorical Aid")
    sanitation = pw("Exhibit C4 - City: Sanitation and Waste Removal")
    parks = pw("Exhibit C7 - City: Parks and Recreation")
    road = km2[4]                                                     # road pavement by after-class
    road_cut_all = float((road[2] + road[3]) / road.sum())
    road_cut_city = float((road[2] + road[3]) / (road[:4].sum()))
    car_share_cut = -cars_fewer / ((seven["cars_owner"] + seven["cars_renter"]) / seven["households"])
    government = {
        "street_maintenance": streets_spend, "state_public_works_aid": state_pw_aid, "sanitation": sanitation,
        "parks_and_recreation": parks, "road_pavement_given_back": [road_cut_all, road_cut_city],
        "street_spend_freed": [streets_spend * road_cut_all, streets_spend * road_cut_city],
        "car_tax_upper_bound_loss": loop["parts"]["personal_property_tax"] * car_share_cut,
        "car_share_cut": car_share_cut,
        "buyout_land_norfolk": gb_land, "buyout_annuity_rate": annuity, "treasury_30y": t30_now,
        "buyout_land_per_household": buyout_land_per_hh,
        "buyout_land_a_year_per_household": gb_land * annuity / hh_n,
    }
    stewards = None
    if steward_pay:
        cost = steward_pay * ASSUME["steward_overhead"][0]
        given_frame_km2 = U["given_back_km2"] + 0.0
        stewards = {"pay": steward_pay, "cost": cost,
                    "count": [f / cost for f in government["street_spend_freed"]],
                    "acres_per_steward": [given_frame_km2 / ACRE_KM2 / (f / cost) for f in
                                          government["street_spend_freed"]],
                    "given_back_frame_acres": given_frame_km2 / ACRE_KM2}

    # ---- Norfolk's loop, for the figure: today, and a year after the move under the market and the climate fund.
    # Pay goes to residents in proportion to how much of the pay earned in Norfolk Norfolk's residents earn (BEA's
    # residence adjustment); the rest goes to people living outside the city. Flows the data doesn't measure (imports,
    # business to business, saving) aren't drawn.
    nor = {"51710": "Norfolk"}
    c4n, c5n = bea("CAINC4", nor), bea("CAINC5N", nor)
    earn_n = bea_sum(c4n, 35)[0]; resid_n = bea_sum(c4n, 42)[0]
    r_res = (earn_n + resid_n) / earn_n
    fed_pay_n = bea_sum(c5n, 2001)[0] + bea_sum(c5n, 2002)[0]
    sl_pay_n = bea_sum(c5n, 2010)[0]
    private_n = earn_n - fed_pay_n - sl_pay_n
    pi_n = bea_sum(c4n, 10)[0]
    irs_n = pd.read_csv(os.path.join(RAW, "irs22.csv"), dtype=str, encoding="latin-1")
    irs_n = irs_n[(irs_n.STATEFIPS == "51") & (irs_n.COUNTYFIPS.str.zfill(3) == "710")]
    usa_n = {k: sum(r.get("aggregated_amount") or 0 for r in
                    json.load(open(os.path.join(RAW, f"usa_{k}.json")))["results"] if r.get("shape_code") == "51710")
             for k in ("contracts",)}
    An = A["Norfolk"]
    cars_n = hh["Norfolk"]["cars_owner"] + hh["Norfolk"]["cars_renter"]
    car_spend_n = cars_n * per_car
    car_pay = dollar["cars"]["pay_per_dollar"]
    land_rent_n = nf["all"]["land"] * y                                # homes' land, at the net yield (estimate)
    consumption_n = pi_n * cons_ratio
    prop_tax_n = An["Exhibit B - City: Real Property"] + An["Exhibit B - City: Personal Property - General"]
    car_cut_n = car_saving * hh_after_n
    unchanged_land_rent = ba["unchanged"]["land"] * y
    windfall_rent = car_saving * hh_after_n * theta
    fund_charge_n = charge * on_trust_after
    streets_n = An["Exhibit C4 - City: Maintenance of Highways, Streets, Bridges, and Sidewalks"] * road_cut_all
    car_tax_n = An["Exhibit B - City: Personal Property - General"] * car_share_cut
    def F(a, b, v, kind, label, measured=True):
        return {"from": a, "to": b, "value": float(v), "kind": kind, "label": label, "measured": measured}
    today = [
        F("firms", "households", private_n * r_res, "local", "private pay to Norfolk's residents"),
        F("firms", "outside", private_n * (1 - r_res), "out", "private pay to people living outside Norfolk"),
        F("federal", "households", fed_pay_n * r_res, "in", "federal civilian and military pay to Norfolk's residents"),
        F("city", "households", sl_pay_n * r_res, "local", "state and local government pay to Norfolk's residents"),
        F("federal", "households", bea_sum(c4n, 47)[0], "in", "benefits: Social Security, Medicare, Medicaid, veterans'"),
        F("outside", "households", bea_sum(c4n, 46)[0], "in", "dividends, interest and rent from outside"),
        F("households", "federal", float(pd.to_numeric(irs_n.A10300).sum()) * 1000 + bea_sum(c4n, 36)[0], "out",
          "federal income tax and social insurance"),
        F("households", "city", prop_tax_n, "local", "property tax, homes and businesses, the car tax included"),
        F("federal", "firms", usa_n["contracts"], "in", "federal contracts performed in Norfolk"),
        F("federal", "city", An["Exhibit B1 - City: Total from the Federal Government"]
          + An["Exhibit B1 - City: Total from the Commonwealth"], "in", "federal and state aid to the city"),
        F("households", "firms", consumption_n - land_rent_n - car_spend_n, "local",
          "household spending, cars and land rent apart (estimated)", False),
        F("households", "firms", car_spend_n * car_pay, "local", "car spending that pays car workers here: 13 cents a"
          " dollar (estimated)", False),
        F("households", "outside", car_spend_n * (1 - car_pay), "out", "car spending on vehicles, fuel and insurance"
          " made elsewhere (estimated)", False),
        F("households", "landholders", land_rent_n, "local", "land rent on Norfolk's homes (estimated)", False),
    ]
    def after(state):
        fl = [dict(f) for f in today]
        for f in fl:
            if f["label"].startswith("car spending that pays"):
                f["value"] -= car_cut_n * car_pay
            if f["label"].startswith("car spending on vehicles"):
                f["value"] -= car_cut_n * (1 - car_pay)
            if f["label"].startswith("property tax"):
                f["value"] -= car_tax_n
        fl.append(F("city", "households", streets_n, "local", "stewards' pay, from street money freed", False))
        land = next(f for f in fl if f["label"].startswith("land rent"))
        spend = next(f for f in fl if f["label"].startswith("household spending"))
        if state == "market":
            land["value"] = land_rent_n - farmland_norfolk * y + windfall_rent
            land["label"] = "land rent: today's, moved to the new city's ground, plus the car saving bid in (estimated)"
        else:
            land["value"] = unchanged_land_rent
            land["label"] = "land rent on ground that keeps its owners (estimated)"
            paying = state == "fund"
            charge_n = fund_charge_n if paying else 0.0
            if paying:
                fl.append(F("households", "fund", charge_n, "fund", "the ground charge, $4,160 a household a year,"
                            " until the last bond is repaid (about 2084)", False))
                fl.append(F("fund", "outside", charge_n, "fund", "repaying the bonds that paid for the land and the"
                            " swaps", False))
            spend["label"] = "household spending, with what the trust leaves them (estimated)"
        # household spending holds at today's share of income; what land and cars no longer take is spent here
        paid = sum(f["value"] for f in fl if f["from"] == "households" and f["to"] in ("landholders", "fund"))
        cars_after = car_spend_n - car_cut_n
        spend["value"] = consumption_n - paid - cars_after
        return fl
    loop_norfolk = {
        "scope": "Norfolk, 2022 dollars a year. Today is 2022; the after states are a year once the move is done.",
        "residents_share_of_pay_earned_here": r_res, "personal_income": pi_n,
        "states": {"today": today, "market": after("market"), "fund": after("fund"), "after_2084": after("after")},
        "car_cut": car_cut_n, "fund_charge": fund_charge_n, "streets_freed": streets_n, "car_tax_cut": car_tax_n,
    }

    # ---- the region's loop: the seven cities, where the same people stay, so pay held at today's is honest. Today is
    # measured as in loop_today. Land under each city's homes is estimated: Norfolk's assessor gives its value and land
    # share; the other cities' homes are valued at Norfolk's assessed value per household scaled by their ACS owner
    # values, and their land shares at Norfolk's scaled by FHFA's county land shares (working paper 19-01, 2022). The
    # move reaches the model's frame only; each city's ground given back is the share of its frame residents who move
    # (Norfolk: 85.0% of residents against 85.3% of land measured). The new city's ground carries non-home land at
    # Norfolk's ratio. The climate fund is built on the same rules as Norfolk's.
    fl_x = openpyxl.load_workbook(os.path.join(RAW, "fhfa_land.xlsx"), read_only=True, data_only=True)
    fhfa = {str(r[2]): float(r[6]) for r in fl_x["Panel Counties"].iter_rows(values_only=True)
            if r and str(r[3]) == "2022" and str(r[2]) in CITIES}
    ls_n = nf["placed"]["land"] / nf["placed"]["value"]               # Norfolk's assessed land share, homes
    v_hh_n = nf["placed"]["value"] / hh_n
    own_avg = {c: hh[c]["owner_value"] / hh[c]["owners"] for c in hh}
    people_today = dict(zip(moves["cities"], moves["people_today"]))
    stays_c = dict(zip(moves["cities"], moves["stays"]))
    reg = {}
    for f, c in CITIES.items():
        V = v_hh_n * own_avg[c] / own_avg["Norfolk"] * hh[c]["households"]
        Lc = V * ls_n * fhfa[f] / fhfa["51710"]
        fs = moves["frame_share"][c]["share"]
        g = 1 - stays_c[c] / people_today[c] if people_today.get(c) else 0.0
        reg[c] = {"value": V, "land": Lc, "land_share": Lc / V, "fhfa_land_share": fhfa[f], "frame_share": fs,
                  "households": hh[c]["households"], "frame_households": hh[c]["households"] * fs,
                  "given_back_share": g}
    # Norfolk measured where it can be
    reg["Norfolk"].update(value=nf["placed"]["value"], land=nf["placed"]["land"],
                          given_back_share_measured=given["land"] / nf["placed"]["land"])
    frame_hh = sum(r["frame_households"] for r in reg.values())
    land_all = sum(r["land"] for r in reg.values())
    land_frame = sum(r["land"] * r["frame_share"] for r in reg.values())
    gb_value_r = {c: r["value"] * r["frame_share"] * r["given_back_share"] for c, r in reg.items()}
    gb_land_r = {c: r["land"] * r["frame_share"] * r["given_back_share"] for c, r in reg.items()}
    gb_units_r = {c: r["frame_households"] * r["given_back_share"] for c, r in reg.items()}
    gb_value_r["Norfolk"], gb_land_r["Norfolk"], gb_units_r["Norfolk"] = given["value"], given["land"], given["units"]
    farm_r_total = float(U["given_back_km2"]) / ACRE_KM2 * farmland_acre
    farm_r = {c: farm_r_total * u / sum(gb_units_r.values()) for c, u in gb_units_r.items()}
    nonhome_ratio = city_land_all / lc.get("homes", 1)                # all uses / homes on the new city's ground
    city_land_r = {c: r["land"] * r["frame_share"] * (1 - r["given_back_share"]) * nonhome_ratio for c, r in reg.items()}
    city_land_r["Norfolk"] = city_land_all
    unchanged_r = {c: 0.0 for c in reg}; unchanged_r["Norfolk"] = ba["unchanged"]["land"]
    unchanged_units_r = ba["unchanged"]["units"]
    swaps_r = {c: (gb_value_r[c] - farm_r[c]) * falling + farm_r[c] * flat for c in reg}
    # ---- the other cities' own parcels (parcels_region.py; Jason, 12-11: "we should also pull real estate data from
    # the other cities", then "Let's wire them in"). Five-floor layout only. Where a city shares assessed values
    # (Virginia Beach, Chesapeake, Newport News, Portsmouth) the new city's land is what its parcels on that ground
    # are assessed at, every use, and homes given back are its parcels on homes ground there, scaled by Norfolk's
    # ratio of homes by use to homes ground (homes ground also holds the churches, schools and corner shops on those
    # squares). Hampton and Suffolk share no values (Jason: "No need to push on Hampton and Suffolk!"): their homes
    # are the estimate raised by the middle of what the estimate missed by in the four cities where it can be checked,
    # and their new-city land is their parcels' area on that ground at the middle price a square metre of the five
    # measured cities. Those two are guesses. Shops ground given back is measured the same way and is NOT in the
    # fund, which swaps homes only; the fund is also shown with it swapped, for Jason to choose.
    estimate_r = {c: {"given_back_value": gb_value_r[c], "given_back_land": gb_land_r[c],
                      "new_city_land": city_land_r[c], "swaps": swaps_r[c]} for c in reg}
    estimate_need_r = sum(city_land_r.values()) + sum(swaps_r.values())
    how_r = {c: "estimated: Norfolk's assessor scaled by ACS owner values and FHFA land shares" for c in reg}
    how_r["Norfolk"] = "measured: homes by use, Norfolk's assessor"
    shops_r, marsh_r, parcels_r = {c: 0.0 for c in reg}, {c: 0.0 for c in reg}, None
    com_new_c, com_gb_c = {c: 0.0 for c in reg}, {c: 0.0 for c in reg}
    ppath = os.path.join(DATA, "output", "parcels_region.json")
    if FIVE and os.path.exists(ppath):
        PC = json.load(open(ppath))["cities"]
        gbh = lambda c, k: PC[c]["ground_today"]["given back"].get("homes", {}).get(k, 0.0)
        k_val, k_land = given["value"] / gbh("Norfolk", "tot"), given["land"] / gbh("Norfolk", "land")
        meas = [c for c in reg if c != "Norfolk" and PC[c]["shares"]["values"]]
        for c in meas:
            gb_value_r[c], gb_land_r[c] = gbh(c, "tot") * k_val, gbh(c, "land") * k_land
            city_land_r[c] = PC[c]["ground"]["new city"]["land"]
            how_r[c] = "measured: its parcels on the model's ground; homes by Norfolk's ratio of homes to homes ground"
        miss_v = float(np.median([gb_value_r[c] / estimate_r[c]["given_back_value"] for c in meas]))
        miss_l = float(np.median([gb_land_r[c] / estimate_r[c]["given_back_land"] for c in meas]))
        price = float(np.median([PC[c]["ground"]["new city"]["land_per_m2"] for c in meas + ["Norfolk"]]))
        shop_share = (sum(PC[c]["ground_today"]["given back"].get("shops", {}).get("tot", 0.0) for c in meas + ["Norfolk"])
                      / sum(gbh(c, "tot") for c in meas + ["Norfolk"]))
        for c in reg:
            if c in meas or c == "Norfolk":
                shops_r[c] = PC[c]["ground_today"]["given back"].get("shops", {}).get("tot", 0.0)
                marsh_r[c] = PC[c]["given_back_marsh_homes"]["tot"] * k_val
            else:
                gb_value_r[c] *= miss_v
                gb_land_r[c] *= miss_l
                city_land_r[c] = PC[c]["ground"]["new city"]["km2"] * 1e6 * price
                shops_r[c] = gb_value_r[c] / k_val * shop_share
                g = PC[c]["ground_today"]["given back"].get("homes", {}).get("km2", 0.0)
                marsh_r[c] = gb_value_r[c] * (PC[c]["given_back_marsh_homes"]["km2"] / g if g else 0.0)
                how_r[c] = ("estimated: no values shared; homes raised by what the estimate missed by where it can be"
                            " checked, new-city land at its parcels' area times the measured cities' middle price")
        marsh_r["Norfolk"] = gr["marsh"]["value"]
        swaps_r = {c: (gb_value_r[c] - farm_r[c]) * falling + farm_r[c] * flat for c in reg}
        for c in meas + ["Norfolk"]:
            com_new_c[c] = PC[c]["ground_today"]["new city"].get("shops", {}).get("land", 0.0)
            com_gb_c[c] = PC[c]["ground_today"]["given back"].get("shops", {}).get("land", 0.0)
        parcels_r = {"homes_by_use_over_homes_ground": {"value": k_val, "land": k_land}, "measured": meas,
                     "estimate_missed_by": {"homes_value": miss_v, "homes_land": miss_l,
                                            "range_value": [float(min(gb_value_r[c] / estimate_r[c]["given_back_value"] for c in meas)),
                                                            float(max(gb_value_r[c] / estimate_r[c]["given_back_value"] for c in meas))]},
                     "new_city_land_price_m2": price, "shops_over_homes_ground_given_back": shop_share}
    com_new_r, com_gb_r = sum(com_new_c.values()), sum(com_gb_c.values())
    need_r = sum(city_land_r.values()) + sum(swaps_r.values())
    on_trust_today_r = sum(r["frame_households"] * (1 - r["given_back_share"]) for r in reg.values())
    on_trust_after_r = frame_hh - unchanged_units_r
    hh_trust_r = on_trust_today_r + (on_trust_after_r - on_trust_today_r) * ramp
    hh_years_pv_r = float((hh_trust_r * disc).sum() * dt)
    charge_r = need_r / hh_years_pv_r
    gb_land_less_farm_r = sum(gb_land_r.values()) - farm_r_total
    rent_mkt_r = (sum(city_land_r.values()) + gb_land_less_farm_r * ramp) * y
    capacity_r = float((rent_mkt_r * disc).sum() * dt)
    take_r = capacity_r + car_saving * hh_years_pv_r
    # a household's ledger by city: what it pays for the ground a year under the market (the land rent on the trust's
    # ground there, plus the car saving bid into rent), under a fund of its own city's, and under the pooled fund, flat
    # (one charge for every household in the seven cities) or in proportion (the same share of what the market would
    # take, everywhere). Households on trust ground are split among cities in proportion to their households in the
    # frame (rule 12: each city keeps its own), as in veto.py. The market side depends on how much of a home's value
    # an assessor puts in the land, and assessors differ (Newport News 16%, Virginia Beach 42%), so it is also shown
    # with FHFA's county land shares applied to the same homes.
    A_pv, B_pv = float((disc).sum() * dt), float((ramp * disc).sum() * dt)
    hh_frame_all = sum(r["frame_households"] for r in reg.values())
    ledger_r = {}
    for c in reg:
        share = reg[c]["frame_households"] / hh_frame_all
        years = hh_years_pv_r * share
        cap = (city_land_r[c] * A_pv + (gb_land_r[c] - farm_r[c]) * B_pv) * y
        cap_f = (city_land_r[c] * A_pv + (gb_value_r[c] * reg[c]["fhfa_land_share"] - farm_r[c]) * B_pv) * y
        uses = city_land_r[c] + swaps_r[c]
        sea = swaps["marsh"] if c == "Norfolk" else (
            marsh_r[c] - farm_r[c] * (marsh_r[c] / gb_value_r[c] if gb_value_r[c] else 0)) * falling
        ledger_r[c] = {"households_on_trust_ground_after": on_trust_after_r * share, "household_years_pv": years,
                       "uses": uses, "market_land_rent": cap / years, "market_with_car_saving": cap / years + car_saving,
                       "market_with_car_saving_fhfa_land": cap_f / years + car_saving,
                       "own_fund": uses / years, "pooled_fund": charge_r, "swaps_below_the_2100_line": sea,
                       "own_fund_without_the_sea": (uses - sea) / years}
    sea_total = sum(v["swaps_below_the_2100_line"] for v in ledger_r.values())
    take_f = sum(v["market_with_car_saving_fhfa_land"] * v["household_years_pv"] for v in ledger_r.values())
    for c, v in ledger_r.items():
        hh_c = v["households_on_trust_ground_after"]
        v["sea_pooled_rest_own"] = v["own_fund_without_the_sea"] + sea_total / hh_years_pv_r
        v["pooled_in_proportion"] = v["market_with_car_saving"] * need_r / take_r
        v["pooled_in_proportion_fhfa_land"] = v["market_with_car_saving_fhfa_land"] * need_r / take_f
        for k in ("pooled_fund", "pooled_in_proportion", "pooled_in_proportion_fhfa_land"):
            v[k + "_pays_in_less_takes_out_a_year"] = (v[k] - v["own_fund"]) * hh_c
        # one city out of a pool in proportion: the share of the market's take the other six would then pay
        tk, tk_f = (v[m] * v["household_years_pv"] for m in ("market_with_car_saving", "market_with_car_saving_fhfa_land"))
        v["in_proportion_the_six_pay_if_it_is_out"] = (need_r - v["uses"]) / (take_r - tk)
        v["in_proportion_the_six_pay_if_it_is_out_fhfa_land"] = (need_r - v["uses"]) / (take_f - tk_f)
    shops_swaps_r = {c: shops_r[c] * falling for c in reg}
    # Commercial ground as its own class (Jason, 12-11, on shops: "we should let the market handle that - it falls
    # under Commerical property"). The fund buys the new city's land under every use, so the ground under its shops is
    # the trust's too. If that ground is let at the market's rent (our reading, shown for the choice; not in the charge
    # above), what would it bring? Commercial land in the five cities with values: what is already on the new city's
    # ground, plus what stands on shops ground given back and follows the shops in, as homes' land does.
    com_pv_r = (com_new_r * A_pv + com_gb_r * B_pv) * y
    commercial_r = {"land_on_new_city_ground": com_new_r, "land_on_shops_ground_given_back": com_gb_r,
                    "yield": y, "rent_a_year_after_the_move": (com_new_r + com_gb_r) * y, "present_value": com_pv_r,
                    "share_of_the_funds_uses": com_pv_r / need_r,
                    "household_charge_with_it": (need_r - com_pv_r) / hh_years_pv_r,
                    "note": "Five cities with assessed values only; Hampton and Suffolk add nothing here. Carried in"
                            " 'rate' below; the flat charge at the top level leaves it out."}
    # ---- the rate the fund carries (Jason, 12-11, asked which: "Ground rent."). Each household's charge is in
    # proportion to the market's ground rent on the trust's residential ground in its city. Commercial ground pays the
    # market's rent, and the market places the shops (Jason: "Yes, and deciding where to locate them"), so that rent
    # comes off what households have to repay. Residential ground is the new city's land less the commercial land on
    # it, plus homes' land given back as it moves in. Hampton and Suffolk share no values, so no commercial rent is
    # counted for them and all their new-city land reads as residential.
    # The bonds (Jason, 12-11: "Bonds should be priced against market returns so liquidation is less attractive"):
    # the same fund at other real rates. Every present value, uses and charges alike, is taken at the bond's rate, so
    # the level charge repays bonds that pay that rate.
    rate_r = None
    if parcels_r:
        def fund_at(r):
            d = np.exp(-r * tt)
            A, B, hhy = float(d.sum() * dt), float((ramp * d).sum() * dt), float((hh_trust_r * d).sum() * dt)
            w = np.exp(-r * ts) / len(ts)
            fall, flt = float((w * (1 - ts / T)).sum()), float(w.sum())
            by = {}
            for c in reg:
                moved = (gb_land_r[c] - farm_r[c]) * B
                by[c] = {"uses": city_land_r[c] + (gb_value_r[c] - farm_r[c]) * fall + farm_r[c] * flt,
                         "com": (com_new_c[c] * A + com_gb_c[c] * B) * y,
                         "res": ((city_land_r[c] - com_new_c[c]) * A + moved) * y,
                         "res_f": ((city_land_r[c] - com_new_c[c]) * A
                                   + (gb_value_r[c] * reg[c]["fhfa_land_share"] - farm_r[c]) * B) * y,
                         "years": hhy * reg[c]["frame_households"] / hh_frame_all}
            tot = lambda k: sum(v[k] for v in by.values())
            return {"by": by, "uses": tot("uses"), "com": tot("com"), "res": tot("res"), "res_f": tot("res_f"),
                    "hhy": hhy}
        def carried(f):
            rr = f["uses"] - f["com"]                                   # what households have to repay
            k, k_f = rr / f["res"], rr / f["res_f"]
            s_take = rr / (f["res"] + car_saving * f["hhy"])            # the other reading: a share of the whole take
            by = {}
            for c, v in f["by"].items():
                g, g_f = v["res"] / v["years"], v["res_f"] / v["years"]
                own = (v["uses"] - v["com"]) / v["years"]
                hh_c = on_trust_after_r * reg[c]["frame_households"] / hh_frame_all
                by[c] = {"ground_rent_a_household_a_year": g, "charge": k * g, "market_take": g + car_saving,
                         "share_of_market_take": k * g / (g + car_saving),
                         "own_fund": own, "against_own_fund": k * g / own - 1,
                         "pays_in_less_takes_out_a_year": (k * g - own) * hh_c,
                         "share_of_ground_rent_the_six_pay_if_it_is_out":
                             (rr - (v["uses"] - v["com"])) / (f["res"] - v["res"]),
                         "ground_rent_fhfa_land": g_f, "charge_fhfa_land": k_f * g_f,
                         "share_of_market_take_fhfa_land": k_f * g_f / (g_f + car_saving),
                         "if_in_proportion_to_all_the_market_would_take": {
                             "charge": s_take * (g + car_saving), "against_own_fund": s_take * (g + car_saving) / own - 1,
                             "pays_in_less_takes_out_a_year": (s_take * (g + car_saving) - own) * hh_c}}
            return {"households_repay": rr, "share_of_market_ground_rent": k,
                    "share_of_market_ground_rent_fhfa_land": k_f,
                    "average_charge_a_household_a_year": rr / f["hhy"],
                    "share_of_market_take": rr / (f["res"] + car_saving * f["hhy"]),
                    "share_of_market_take_fhfa_land": rr / (f["res_f"] + car_saving * f["hhy"]), "by_city": by}
        base = fund_at(d_real)                                          # the known fund, reproduced before anything is read off
        assert abs(base["uses"] / need_r - 1) < 1e-9 and abs(base["hhy"] / hh_years_pv_r - 1) < 1e-9
        assert abs(base["com"] / com_pv_r - 1) < 1e-9 and abs((base["res"] + com_new_r * A_pv * y) / capacity_r - 1) < 1e-9
        rate_r = {"design": "Households in proportion to the market's ground rent on the trust's residential ground in"
                            " their city; commercial ground at the market's rent.",
                  "revenue_requirement": need_r, "commercial_rent_present_value": com_pv_r, **carried(base)}
        # corporate yields and the mortgage rate over the same days as the public's real rate, less expected inflation
        win = tips.index[-60:]
        expected = float((t30.reindex(win) - tips.reindex(win)).mean()) / 100
        real = lambda series: float(fred(series).reindex(win).mean()) / 100 - expected
        mort = fred("MORTGAGE30US")
        mort_real = float(mort[(mort.index >= win[0]) & (mort.index <= win[-1])].mean()) / 100 - expected
        n_b = ASSUME["fund_bond_years"][0]
        worth = lambda coupon, r: coupon * (1 - (1 + r) ** -n_b) / r + (1 + r) ** -n_b    # of a dollar's bond, interest only
        def at(r):
            f = fund_at(r); cr = carried(f)
            return {"real_rate": r, "uses": f["uses"], "commercial_rent_present_value": f["com"],
                    **{k: cr[k] for k in ("households_repay", "share_of_market_ground_rent",
                                          "average_charge_a_household_a_year", "share_of_market_take",
                                          "share_of_market_take_fhfa_land")},
                    "a_bond_paying_the_public_rate_is_worth": worth(d_real, r)}
        def solve(fn, lo=0.0005, hi=0.20):
            for _ in range(60):
                mid = (lo + hi) / 2
                lo, hi = (mid, hi) if fn(mid) < 0 else (lo, mid)
            return (lo + hi) / 2
        rate_r["bonds"] = {
            "expected_inflation": expected, "bond_years": n_b,
            "priced_against": {"the public's rate (30-year inflation-protected Treasuries)": at(d_real),
                               "Aaa corporate bonds": at(real("DAAA")), "Baa corporate bonds": at(real("DBAA")),
                               "a 30-year mortgage": at(mort_real), "what a landlord nets": at(y)},
            "households_pay_the_markets_ground_rent_at": solve(
                lambda r: carried(fund_at(r))["share_of_market_ground_rent"] - 1),
            "households_pay_all_the_market_would_take_at": solve(
                lambda r: carried(fund_at(r))["share_of_market_take"] - 1),
            "note": "Real rates: each yield averaged over the same 60 trading days as the public's rate, less the"
                    " inflation the market expects (30-year Treasuries less the inflation-protected ones). 'Worth' is"
                    " what a dollar of a bond paying the public's rate would sell for if buyers asked the row's rate."}
    # The fund as a permanent fund (Jason, 12-12: "Ground rent would allow the fund to self-capitalize over time. If this
    # is something like a SWF we could grow it with strategic management"). Households pay the market's ground rent on
    # the trust's residential ground and no more, commercial ground pays the market's rent, and the bonds cost what the
    # bond market asks. What moves is the date the debt is cleared; the rent goes on after it. The debt is followed
    # year by year: D' = r D + swaps - rent, from the land bought at the start.
    if rate_r:
        L0 = sum(city_land_r.values())
        gbv, frm, gbl = sum(gb_value_r.values()), sum(farm_r.values()), sum(gb_land_r.values())
        YEARS, NP = 400.0, 80000
        tp = (np.arange(NP) + 0.5) * YEARS / NP
        dtp = YEARS / NP
        te = tp + dtp / 2                                               # cell ends
        ramp_p = np.minimum(tp / T, 1.0)
        res_p = ((L0 - com_new_r) + (gbl - frm) * ramp_p) * y           # the market's ground rent, residential ground
        com_p = (com_new_r + com_gb_r * ramp_p) * y                     # and commercial ground
        car_p = car_saving * (on_trust_today_r + (on_trust_after_r - on_trust_today_r) * ramp_p)
        swap_p = np.where(tp < T, ((gbv - frm) * (1 - tp / T) + frm) / T, 0.0)
        START = 2084 - H                                                # the model's last bond is repaid about 2084
        def pv(x, r, upto=None):
            m = tp < upto if upto else slice(None)
            return float((x[m] * np.exp(-r * tp[m])).sum() * dtp)
        # the known fund first: the same uses and the same rent to 2084 at the public's rate, before anything is read off
        assert abs((L0 + pv(swap_p, d_real)) / need_r - 1) < 1e-4
        assert abs(pv(res_p, d_real, H) / base["res"] - 1) < 1e-4 and abs(pv(com_p, d_real, H) / base["com"] - 1) < 1e-4
        rent_ss, res_ss, com_ss = float(res_p[-1] + com_p[-1]), float(res_p[-1]), float(com_p[-1])
        land_p = (res_p + com_p) / y                                    # the land the trust holds, at today's values
        MARKS = (2040, 2050, 2060, 2070, 2084, 2100, 2126)
        def path(r, k=1.0, keep=d_real):
            """Debt at rate r, households paying k times ground rent, until it is cleared; after that the rent is kept
            and the balance earns `keep`."""
            inc = k * res_p + com_p
            D = np.exp(r * te) * (L0 + np.cumsum((swap_p - inc) * np.exp(-r * tp)) * dtp)
            hit = np.nonzero(D <= 0)[0]
            at = lambda yr: int(np.searchsorted(te, yr - START))
            out = {"real_rate": r, "households_pay_of_ground_rent": k,
                   "debt_by_year": {str(m): float(max(D[at(m)], 0.0)) for m in MARKS},
                   "cleared_in": None, "years_to_clear": None}
            if len(hit):
                c = int(hit[0]); tc = float(te[c]); peak = int(np.argmax(D[:c + 1]))
                inc_ss = k * res_ss + com_ss
                held = lambda t: inc_ss * (np.exp(keep * (t - tc)) - 1) / keep if t > tc else 0.0
                worth = np.nonzero(land_p[:c + 1] >= D[:c + 1])[0]
                out.update({"cleared_in": START + tc, "years_to_clear": tc,
                            "peak_debt": float(D[peak]), "peak_year": float(START + te[peak]),
                            "interest_a_year_at_the_peak": float(D[peak] * r),
                            "rent_over_interest_at_the_peak": float(inc[peak] / (D[peak] * r)),
                            "rent_over_interest_when_the_move_is_done": float(inc_ss / (D[at(START + T)] * r)),
                            "debt_when_the_move_is_done": float(D[at(START + T)]),
                            "land_held_covers_the_debt_from": float(START + te[worth[0]]) if len(worth) else None,
                            "rent_kept_a_year_after": inc_ss,
                            "paid_in_until_it_is_cleared": float(inc[:c + 1].sum() * dtp),
                            "of_which_interest": float(inc[:c + 1].sum() * dtp - (L0 + swap_p.sum() * dtp)),
                            "holds": {"25_years_after_it_is_cleared": float(held(tc + 25)),
                                      "in_2100": float(held(2100 - START)), "in_2126": float(held(2126 - START)),
                                      "at_a_real_return_of": keep}})
            return out
        # what the venture returns for ever: the rate at which rent for ever just repays the uses
        npv = lambda r, k=1.0, g=0.0, take=False: (pv((k * res_p + com_p + (car_p if take else 0.0)) * np.exp(g * tp), r)
                                                   - L0 - pv(swap_p, r))
        r_star = solve(lambda r: -npv(r))
        by_2084 = solve(lambda r: (L0 + pv(swap_p, r)) - pv(res_p + com_p, r, H))
        aaa = real("DAAA")
        k_2084 = lambda r: (L0 + pv(swap_p, r) - pv(com_p, r, H)) / pv(res_p, r, H)
        rate_r["permanent_fund"] = {
            "what": "The fund if households pay the market's ground rent on the trust's residential ground (no more),"
                    " commercial ground pays the market's rent, the bonds cost what the bond market asks, and the rent"
                    " goes on after the debt is cleared. Real 2022 dollars; ground rent held level.",
            "starts": float(START), "the_move_is_done": float(START + T),
            "spends": {"land_at_the_start": L0, "swaps_over_the_term": float(swap_p.sum() * dtp),
                       "total": L0 + float(swap_p.sum() * dtp)},
            "ground_rent_a_year": {"at_the_start": float(res_p[0] + com_p[0]), "after_the_move": rent_ss,
                                   "of_which_commercial": com_ss, "from_households": res_ss,
                                   "a_household_on_trust_ground": res_ss / on_trust_after_r,
                                   "moved_in_with_the_people": float(rent_ss - (res_p[0] + com_p[0]))},
            "land_the_trust_holds_after_the_move": rent_ss / y,
            "priced_against": {"the public's rate (30-year inflation-protected Treasuries)": path(d_real),
                               "Aaa corporate bonds": path(aaa), "Baa corporate bonds": path(real("DBAA")),
                               "a 30-year mortgage": path(mort_real), "what a landlord nets": path(y)},
            "the_venture_returns_for_ever": {
                "on_ground_rent": r_star,
                "if_households_paid_all_the_market_would_take": solve(lambda r: -npv(r, take=True)),
                "if_ground_rent_rose_half_a_point_a_year": solve(lambda r: -npv(r, g=0.005)),
                "if_ground_rent_rose_a_point_a_year": solve(lambda r: -npv(r, g=0.01)),
                "note": "The real rate at which rent for ever just repays the land and the swaps. Bonds cheaper than"
                        " this, the debt is cleared in the end; dearer, the interest outruns the rent."},
            "ground_rent_clears_the_debt_by_2084_at_or_below": by_2084,
            "at_the_aaa_rate_if_households_pay": {
                "share_of_ground_rent_that_clears_it_by_2084": k_2084(aaa),
                **{f"{k:.2f}": path(aaa, k) for k in (1.0, 1.05, 1.10, k_2084(aaa))}},
            "note": "'Holds' is rent kept after the debt is cleared, earning the public's real rate; the land is"
                    " besides. A row that is never cleared has no peak: its debt grows without end unless households"
                    " pay more than ground rent.",
        }
        # A household's numbers, a year, once the move is done (Jason, 12-12: "Show me the numbers comparison for a
        # household!"). The market takes the ground rent and the car saving bid into it; the trust takes ground rent,
        # or the share of it that clears the debt by 2084 at the Aaa price, and the household keeps the rest.
        PF = rate_r["permanent_fund"]
        k84 = k_2084(aaa)
        slow, fast = PF["at_the_aaa_rate_if_households_pay"]["1.00"], path(aaa, k84)
        def hh_row(g):
            return {"ground_rent": g, "the_market_takes": g + car_saving,
                    "the_trust_at_ground_rent": g, "keeps_at_ground_rent": car_saving,
                    "the_trust_at_the_2084_share": k84 * g, "keeps_at_the_2084_share": car_saving - (k84 - 1) * g,
                    "the_2084_share_costs_more_a_year": (k84 - 1) * g,
                    "over_a_30_year_stay": {"the_market": 30 * (g + car_saving), "ground_rent": 30 * g,
                                            "the_2084_share": 30 * k84 * g}}
        by_hh = {}
        for c in reg:
            hh_c = on_trust_after_r * reg[c]["frame_households"] / hh_frame_all
            g_c = ((city_land_r[c] - com_new_c[c]) + (gb_land_r[c] - farm_r[c])) * y / hh_c
            by_hh[c] = {**hh_row(g_c), "against_the_carried_table": g_c / rate_r["by_city"][c]["ground_rent_a_household_a_year"] - 1}
        g_all = res_ss / on_trust_after_r
        span = slow["cleared_in"] - PF["the_move_is_done"]              # the move done to the slow road's last year
        fast_yrs = fast["cleared_in"] - PF["the_move_is_done"]
        PF["a_household"] = {
            "what": "A household on the trust's ground, a year, once the move is done (2054). Real 2022 dollars.",
            "the_2084_share_of_ground_rent": k84, "average": hh_row(g_all), "by_city": by_hh,
            "the_two_roads_at_the_aaa_price": {
                "ground_rent": {"cleared_in": slow["cleared_in"], "paid_in_until_it_is_cleared": slow["paid_in_until_it_is_cleared"],
                                "of_which_interest": slow["of_which_interest"],
                                "interest_a_household_on_trust_ground": slow["of_which_interest"] / on_trust_after_r},
                "the_2084_share": {"cleared_in": fast["cleared_in"], "paid_in_until_it_is_cleared": fast["paid_in_until_it_is_cleared"],
                                   "of_which_interest": fast["of_which_interest"],
                                   "interest_a_household_on_trust_ground": fast["of_which_interest"] / on_trust_after_r},
                "a_household_from_2054_to_the_slow_roads_end": {
                    "years": span, "ground_rent_all_the_way": span * g_all,
                    "the_2084_share_then_nothing": fast_yrs * k84 * g_all,
                    "the_2084_share_then_ground_rent_to_the_region": fast_yrs * k84 * g_all + (span - fast_yrs) * g_all,
                    "of_which_to_the_region_not_bondholders": (span - fast_yrs) * g_all}},
            "after_the_debt_is_cleared": {
                "stop_charging_keeps_a_year": g_all + car_saving, "of_which_ground_rent": g_all,
                "spend_it_a_household_on_trust_ground_a_year": rent_ss / on_trust_after_r,
                "keep_it_25_years_a_household_on_trust_ground": slow["holds"]["25_years_after_it_is_cleared"] / on_trust_after_r},
            "note": "By city the ground rent is the year's once the move is done, so it reads a little off the carried"
                    " table's, which averages over the years of the move ('against_the_carried_table').",
        }
    # Who the fund pays: the part of its spending that would go to company owners (Jason, 12-11: "the opportunity for
    # investors is to move from landlords to bondholders"). Owner types are known for four cities. The share on ground
    # given back is of every use there, shops included, so it reads a little high for homes: on Norfolk's own roll
    # companies hold 17.5% of homes given back, against 24% of all the ground given back here.
    companies_r = {}
    if parcels_r:
        INV = ("entity", "sfr_operator", "bank")
        for c in reg:
            o = PC[c].get("owners")
            if not o or not PC[c]["shares"]["values"]:
                continue
            part = lambda g, key: (sum(x[key] for k, x in o[g].items() if k in INV)
                                   / (sum(x[key] for x in o[g].values()) or 1.0))
            gbs, ncs = part("given back", "tot"), part("new city", "land")
            companies_r[c] = {"share_of_value_on_ground_given_back": gbs, "share_of_land_on_new_city_ground": ncs,
                              "of_swaps": swaps_r[c] * gbs, "of_new_city_land": city_land_r[c] * ncs,
                              "uses": swaps_r[c] + city_land_r[c]}
    fund_region = {
        "by_city": {c: {**reg[c], "given_back_value": gb_value_r[c], "given_back_land": gb_land_r[c],
                        "homes_given_back": gb_units_r[c], "farmland": farm_r[c], "new_city_land": city_land_r[c],
                        "swaps": swaps_r[c], "how": how_r[c], "estimate": estimate_r[c],
                        "shops_ground_given_back": shops_r[c], "homes_given_back_below_the_2100_line": marsh_r[c],
                        "ledger": ledger_r[c]} for c in reg},
        "uses": {"new_city_land": sum(city_land_r.values()), "swaps": sum(swaps_r.values()), "total": need_r},
        "estimate": {"uses_total": estimate_need_r, "charge_per_household_a_year": estimate_need_r / hh_years_pv_r},
        "parcels": parcels_r,
        "with_shops": {"shops_ground_given_back": sum(shops_r.values()), "swaps_for_shops": sum(shops_swaps_r.values()),
                       "uses_total": need_r + sum(shops_swaps_r.values()),
                       "charge_per_household_a_year": (need_r + sum(shops_swaps_r.values())) / hh_years_pv_r,
                       "note": "Shops ground given back is NOT in the fund above, which swaps homes only. This is the"
                               " fund if it were swapped on the same falling schedule."},
        "swaps_below_the_2100_line": sea_total,
        "fund_share_of_market_take_fhfa_land": need_r / take_f,
        "commercial_ground_at_market": commercial_r,
        **({"rate": rate_r, "household_years_present_value": hh_years_pv_r} if rate_r else {}),
        "paid_to_company_owners": {"by_city": companies_r,
                                   "total": sum(v["of_swaps"] + v["of_new_city_land"] for v in companies_r.values()),
                                   "of_uses_in_those_cities": sum(v["uses"] for v in companies_r.values())},
        "charge_per_household_a_year": charge_r, "households_on_trust_ground": {"today": on_trust_today_r,
                                                                                "after": on_trust_after_r},
        "market_land_take_with_car_saving": take_r, "fund_share_of_market_take": need_r / take_r,
        "nonhome_land_ratio_new_city": nonhome_ratio, "farmland": farm_r_total,
        "note": ("Norfolk measured by use; Virginia Beach, Chesapeake, Newport News and Portsmouth from their own"
                 " parcels (parcels_region.py); Hampton and Suffolk estimated." if parcels_r else
                 "Norfolk measured; the other six cities estimated from Norfolk's assessor, ACS owner values and FHFA's"
                 " county land shares.") + " Present values at the public's real rate, swaps evenly over the term."
                + (" The top-level charge is the flat one with households carrying the whole fund; the rate the fund"
                   " carries is under 'rate'." if rate_r else ""),
    }
    # the loop itself
    lp = loop["parts"]
    r_res_r = (lp["earnings_place_of_work"] + lp["residence_adjustment"]) / lp["earnings_place_of_work"]
    fed_pay_r = lp["federal_civilian"] + lp["military"]
    cars_r = seven["cars_owner"] + seven["cars_renter"]
    car_spend_r = cars_r * per_car
    car_cut_r = car_saving * frame_hh
    car_tax_r = lp["personal_property_tax"] * car_share_cut * frame_hh / seven["households"]
    streets_r = government["street_spend_freed"][0]
    land_rent_r = land_all * y
    windfall_rent_r = car_saving * frame_hh * theta
    consumption_r = loop["personal_income"] * cons_ratio
    charge_drawn_r = rate_r["average_charge_a_household_a_year"] if rate_r else charge_r
    fund_charge_r = charge_drawn_r * on_trust_after_r
    today_r = [
        F("firms", "households", lp["private_earnings"] * r_res_r, "local", "private pay to the region's residents"),
        F("firms", "outside", lp["private_earnings"] * (1 - r_res_r), "out", "private pay to people living outside"
          " the seven cities"),
        F("federal", "households", fed_pay_r * r_res_r, "in", "federal civilian and military pay to the region's"
          " residents"),
        F("city", "households", lp["state_local_pay"] * r_res_r, "local", "state and local government pay to the"
          " region's residents"),
        F("federal", "households", lp["transfers"], "in", "benefits: Social Security, Medicare, Medicaid, veterans'"),
        F("outside", "households", lp["dividends_interest_rent"], "in", "dividends, interest and rent from outside"),
        F("households", "federal", lp["fed_income_tax"] + lp["social_insurance"], "out",
          "federal income tax and social insurance"),
        F("households", "city", lp["real_property_tax"] + lp["personal_property_tax"], "local",
          "property tax, homes and businesses, the car tax included"),
        F("federal", "firms", lp["fed_contracts"], "in", "federal contracts performed in the seven cities"),
        F("federal", "city", lp["federal_aid"] + lp["state_aid"], "in", "federal and state aid to the seven cities"),
        F("households", "firms", consumption_r - land_rent_r - car_spend_r, "local",
          "household spending, cars and land rent apart (estimated)", False),
        F("households", "firms", car_spend_r * car_pay, "local", "car spending that pays car workers here: 13 cents a"
          " dollar (estimated)", False),
        F("households", "outside", car_spend_r * (1 - car_pay), "out", "car spending on vehicles, fuel and insurance"
          " made elsewhere (estimated)", False),
        F("households", "landholders", land_rent_r, "local", "land rent on the region's homes (estimated)", False),
    ]
    def after_r(state):
        fl = [dict(f) for f in today_r]
        for f in fl:
            if f["label"].startswith("car spending that pays"):
                f["value"] -= car_cut_r * car_pay
            if f["label"].startswith("car spending on vehicles"):
                f["value"] -= car_cut_r * (1 - car_pay)
            if f["label"].startswith("property tax"):
                f["value"] -= car_tax_r
        fl.append(F("city", "households", streets_r, "local", "stewards' pay, from street money freed", False))
        land = next(f for f in fl if f["label"].startswith("land rent"))
        spend = next(f for f in fl if f["label"].startswith("household spending"))
        if state == "market":
            land["value"] = land_rent_r - farm_r_total * y + windfall_rent_r
            land["label"] = "land rent: today's, moved to the new city's ground, plus the car saving bid in (estimated)"
        else:
            land["value"] = (land_all - land_frame + sum(unchanged_r.values())) * y
            land["label"] = "land rent on ground the move doesn't reach (estimated)"
            if state == "fund":
                fl.append(F("households", "fund", fund_charge_r, "fund", f"the ground charge, ${charge_drawn_r:,.0f} a"
                            " household a year" + (" on average, in proportion to ground rent" if rate_r else "")
                            + ", until the last bond is repaid (about 2084)", False))
                fl.append(F("fund", "outside", fund_charge_r, "fund", "repaying the bonds that paid for the land and"
                            " the swaps" + (" (the trust's commercial ground rent, which this loop does not draw,"
                                            " repays the rest)" if rate_r else ""), False))
            spend["label"] = "household spending, with what the trust leaves them (estimated)"
        paid = sum(f["value"] for f in fl if f["from"] == "households" and f["to"] in ("landholders", "fund"))
        spend["value"] = consumption_r - paid - (car_spend_r - car_cut_r)
        return fl
    loop_region = {
        "scope": "The seven cities, 2022 dollars a year. The move reaches the model's frame; the same people stay in the"
                 " region, so pay is held at today's.",
        "residents_share_of_pay_earned_here": r_res_r, "personal_income": loop["personal_income"],
        "earnings_place_of_work": lp["earnings_place_of_work"], "federal_pay_earned_here": fed_pay_r,
        "states": {"today": today_r, "market": after_r("market"), "fund": after_r("fund"),
                   "after_2084": after_r("after")},
        "car_cut": car_cut_r, "fund_charge": fund_charge_r, "streets_freed": streets_r, "car_tax_cut": car_tax_r,
        "frame_households": frame_hh, "households": seven["households"], "land_under_homes": land_all,
        "land_under_frame_homes": land_frame,
    }

    out = {
        "scope": "The seven cities of South Hampton Roads and the Peninsula: Chesapeake, Hampton, Newport News, Norfolk,"
                 " Portsmouth, Suffolk, Virginia Beach. Money in 2022 dollars, a year, unless marked.",
        "assume": {k: {"value": v[0], "why": v[1]} for k, v in ASSUME.items()},
        "loop": loop, "dollar": dollar, "households": {"by_city": hh, "seven": seven, "frame": frame},
        "cars": cars, "norfolk": nf, "owner_value_moving_frame": owner_value_moving,
        "yields": {"gross": gross_yield, "net": net_yield, "trust_real": d_real, "house_real_growth": g_real,
                   "norfolk_rent_per_renter": norfolk_rent_per_renter, "rental_value_per_unit": v_unit},
        "risk": risk, "windfall_per_household": windfall_per_hh,
        "windfall_frame": windfall_per_hh * frame["households"],
        "farmland_acre": farmland_acre, "norfolk_given_back_km2": given_km2, "classes": classes,
        "buildings_left": buildings, "paths": paths, "paths_at_market_yield": paths_at_market_yield,
        "paths_note": paths_note, "homes_share_of_new_city_land": homes_share_city_land, "government": government,
        "stewards": stewards, "trustee": trustee, "climate_fund": fund, "loop_norfolk": loop_norfolk,
        "climate_fund_region": fund_region, "loop_region": loop_region,
    }
    json.dump(out, open(OUT, "w"), indent=1, default=float)
    report(out)


def consumption_ratio():
    """BEA 2022, the nation: personal consumption expenditures / personal income (FRED PCE and PI, monthly)."""
    return float(fred("PCE").loc[YEAR].mean() / fred("PI").loc[YEAR].mean())


def farmland_virginia():
    for line in open(os.path.join(RAW, "land0825.txt")):
        if line.strip().startswith("Virginia ..."):
            return float(line.split(":")[1].split()[4].replace(",", ""))   # the first table: farm real estate, 2025
    raise ValueError("Virginia not found")


def report(o):
    M = lambda v: f"${v / 1e9:,.2f}B"
    K = lambda v: f"${v:,.0f}"
    p = o["loop"]["parts"]
    print("THE LOOP, seven cities, 2022")
    for f in o["loop"]["flows"]:
        print(f"  {f[0]:>11} -> {f[1]:<12} {M(f[2]):>10}  {'' if f[4] else '(est) '}{f[3]}")
    print("  personal income", M(o["loop"]["personal_income"]))
    c = o["cars"]
    print("CARS", f"{c['fewer_per_household']:.3f} a household (ci90 {c['ci90'][0]:.3f} to {c['ci90'][1]:.3f}),",
          K(c["saving_per_household"]), "a year; frame", M(c["saving_frame"]), "; car pay lost", M(c["local_pay_lost"]),
          f"({c['jobs_lost']:,.0f} jobs); spent like eating out", M(c["local_pay_if_spent_like_eating_out"]),
          f"({c['jobs_if_spent_like_eating_out']:,.0f} jobs)")
    d = o["dollar"]
    print("DOLLAR", {k: {kk: round(vv, 3) for kk, vv in v.items()} for k, v in d.items()})
    n = o["norfolk"]
    print("NORFOLK homes placed", n["placed"], "of", n["all"])
    for k, v in n["by_after"].items():
        print(f"  {k:>10}: units {v['units']:>7,}  value {M(v['value'])}  land {M(v['land'])}")
    print("  given back share: value", round(n["given_back_share_value"], 3), "units", round(n["given_back_share_units"], 3))
    print("  entity share of value:", {k: round(v, 3) for k, v in n["entity_share_value"].items()})
    print("  rental units given back:", {k: round(v, 3) for k, v in n["rental_units_given_back_share"].items()})
    print("  owners top:", n["owners_top"])
    print("FRAME owner-occupied value on ground given back", M(o["owner_value_moving_frame"]))
    y = o["yields"]
    print("YIELDS gross", round(y["gross"], 4), "net", {k: round(v, 4) for k, v in y["net"].items()},
          "trust real", round(y["trust_real"], 4), "house real growth", round(y["house_real_growth"], 4),
          "value/unit", K(y["rental_value_per_unit"]), "rent/renter", K(y["norfolk_rent_per_renter"]))
    print("RISK", json.dumps(o["risk"], indent=None))
    print("WINDFALL per household", K(o["windfall_per_household"]), "frame", M(o["windfall_frame"]))
    print("FARMLAND", K(o["farmland_acre"]), "an acre; Norfolk given back km2", round(o["norfolk_given_back_km2"], 1))
    print("CLASSES", json.dumps(o["classes"], default=float))
    print("BUILDINGS LEFT", json.dumps(o["buildings_left"], default=float))
    print("homes' share of the new city's land", round(o["homes_share_of_new_city_land"], 3),
          o["norfolk"]["land_by_after_use"])
    for lab, key in (("trust cap at the public's cost of capital", "paths"), ("trust cap at the market's yield",
                                                                          "paths_at_market_yield")):
        print("PATHS (wealth per household or unit),", lab)
        for who, ps in o[key].items():
            print(f"  {who:>26}: " + "  ".join(f"{k} {K(v):>11}" for k, v in ps.items()))
    g = o["government"]
    print("GOV", {k: (round(v, 3) if isinstance(v, float) else v) for k, v in g.items()})
    print("STEWARDS", o["stewards"])
    print("TRUSTEE", json.dumps(o["trustee"], indent=1, default=float))
    print("CLIMATE FUND", json.dumps(o["climate_fund"], indent=1, default=float))


if __name__ == "__main__":
    main()
