"""Fetch what the household-flows model (unsprawl_flows.py) reads, into data/raw/flows/ (gitignored).

The seven cities are Chesapeake, Hampton, Newport News, Norfolk, Portsmouth, Suffolk and Virginia Beach (FIPS 51550,
51650, 51700, 51710, 51740, 51800, 51810), all for 2022 unless noted.

  bea/            BEA regional income, CAINC4 (personal income and its parts) and CAINC5N (earnings by industry),
                  Virginia's files only
  usa_*.json      USAspending, federal fiscal year 2022, by county of performance: contracts, grants, direct
                  payments, loans
  irs22.csv       IRS Statistics of Income, county data 2022 (AGI, income tax liability)
  govunit22.txt   Census Bureau, 2022 state and local government finances, the individual unit file, the seven city
                  governments' lines only
  apa22.xlsx      Virginia Auditor of Public Accounts, Comparative Report of Local Government Revenues and
                  Expenditures, year ended 30 June 2022 (the car tax, state aid, street maintenance, parks)
  acs/            ACS 2019-2023 five-year tables (tenure, units in structure, rent, value, owner costs, cars), the
                  seven cities, the metro and the US
  fred/           FRED: the FHFA house price index for the Virginia Beach-Norfolk metro, CPI, mortgage and Treasury
                  rates, and the BEA consumption lines for eating out and cars
  land0825.txt    USDA NASS Land Values 2025 summary (Virginia farm real estate per acre)
  cbp22co.zip     Census County Business Patterns 2022 (jobs and payroll by industry)
  owners.csv      Norfolk's assessor (data.norfolk.gov m5ya-5grb, effective 1 July 2025): each account's use, value and
                  building area, with its owner reduced to a type at fetch time (individual, trust, entity, nonprofit,
                  public, bank, single-family rental operator). Owner names are never written.
  fhfa_land.xlsx  FHFA, The Price of Residential Land for Counties, ZIP Codes, and Census Tracts (working paper 19-01),
                  version 4.0, June 2024: land share of single-family property value by county, 2012-2023
  owners_top.json How concentrated apartment ownership is (shares held by the largest owners), computed at fetch time,
                  without names.

    python3 data/scripts/fetch_flows.py
"""
import collections
import io
import json
import os
import re
import sys
import urllib.request
import zipfile

import pandas as pd

RAW = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "raw", "flows")
UA = {"User-Agent": "research-fetch/0.1"}
FIPS = ["51550", "51650", "51700", "51710", "51740", "51800", "51810"]
GOV_IDS = ["512550114563", "512650136056", "512700176784", "512710136057", "512740194641", "512800176788",
           "512810202751"]
FRED = ["ATNHPIUS47260Q", "CPIAUCSL", "MORTGAGE30US", "DGS30", "DFII30", "PCE", "PI",
        "DPMBRC1A027NBEA", "DMOTRC1A027NBEA", "DMFLRC1A027NBEA", "DMVSRC1A027NBEA", "DTINRC1A027NBEA"]
# corporate bond yields, to price the fund's bonds against the market (Jason, 12-11). A step of its own, so the
# series above keep the dates the published runs were made on.
FRED_BONDS = ["DAAA", "DBAA"]
ACS = ["b25003", "b25032", "b25044", "b25064", "b25065", "b25070", "b25077", "b25081", "b25082", "b25089", "b25119"]
ACS_URL = "https://www2.census.gov/programs-surveys/acs/summary_file/2023/table-based-SF/data/5YRData/acsdt5y2023-{}.dat"
ACS_GEO = {"0500000US" + f for f in FIPS} | {"310M700US47260", "0100000US"}
APA = "https://dlasprodpublic.blob.core.windows.net/apa/BE3585AC-EEBD-4418-8FC1-3E78DA858C35.xlsx"
NASS = "https://esmis.nal.usda.gov/sites/default/release-files/pn89d6567/2n49w148w/1g05hb655/land0825.txt"
FHFA_LAND = "https://www.fhfa.gov/document/land-prices_2024_20_june.xlsx"
CBP = "https://www2.census.gov/programs-surveys/cbp/datasets/2022/cbp22co.zip"
IRS = "https://www.irs.gov/pub/irs-soi/22incyallnoagi.csv"
GOVFIN = "https://www2.census.gov/programs-surveys/gov-finances/tables/2022/2022_Individual_Unit_File.zip"
ASSESS = "https://data.norfolk.gov/resource/m5ya-5grb.csv"
USA = "https://api.usaspending.gov/api/v2/search/spending_by_geography/"
AWARDS = {"contracts": ["A", "B", "C", "D"], "grants": ["02", "03", "04", "05"], "direct": ["06", "10"],
          "loans": ["07", "08"]}

# Owner types, by name. Order matters: public bodies, then banks, nonprofits, named single-family rental operators,
# business entities, trusts, and everyone else is an individual.
PUBLIC = re.compile(r"\b(CITY OF|COMMONWEALTH|UNITED STATES|HOUSING AUTHORITY|REDEVELOPMENT|SCHOOL BOARD|COUNTY OF)\b",
                    re.I)
BANK = re.compile(r"\b(BANK|MORTGAGE|FEDERAL NATIONAL|FANNIE|FREDDIE|SECRETARY OF HOUSING|HUD)\b", re.I)
NONPROFIT = re.compile(r"\b(CHURCH|MINISTR\w*|FOUNDATION|HABITAT|DIOCESE|SOCIETY|CONGREGATION|TEMPLE|MOSQUE|"
                       r"COMMUNITY DEVELOPMENT CORP)\b", re.I)
SFR = re.compile(r"\b(INVITATION HOMES|AMH|AMERICAN HOMES 4 RENT|PROGRESS RESIDENTIAL|TRICON|FIRSTKEY|VINEBROOK|"
                 r"MAIN STREET RENEWAL|HOME PARTNERS|HPA|PRETIUM|BLACKSTONE|AMHERST|CERBERUS|STARWOOD WAYPOINT)\b", re.I)
ENTITY = re.compile(r"\b(L ?L ?C|INC|CORP|CORPORATION|L ?P|LTD|LC|COMPANY|CO|PARTNERS|PARTNERSHIP|HOLDINGS?|"
                    r"PROPERT(Y|IES)|REALTY|INVESTMENTS?|INVESTORS|CAPITAL|GROUP|ASSOCIATES|FUND|BORROWER|OWNER|"
                    r"HOMES|RESIDENTIAL|APARTMENTS?|MANAGEMENT|DEVELOPMENT|ESTATES?|VENTURES?|ENTERPRISES?|REIT)\b",
                    re.I)
TRUST = re.compile(r"\b(TRUST|TRUSTEES?|TRS|TR|REVOCABLE|LIVING)\b", re.I)


def owner_type(name):
    n = str(name or "")
    for kind, rx in (("public", PUBLIC), ("bank", BANK), ("nonprofit", NONPROFIT), ("sfr_operator", SFR),
                     ("entity", ENTITY), ("trust", TRUST)):
        if rx.search(n):
            return kind
    return "individual"


def get(url, data=None, headers=None):
    req = urllib.request.Request(url, data=data, headers={**UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=600) as r:
        return r.read()


def save(name, blob):
    path = os.path.join(RAW, name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(blob)
    print(f"  {name}: {len(blob):,} bytes")


def bea():
    for t in ("CAINC4", "CAINC5N"):
        z = zipfile.ZipFile(io.BytesIO(get(f"https://apps.bea.gov/regional/zip/{t}.zip")))
        va = [n for n in z.namelist() if "_VA_" in n and n.endswith(".csv")][0]
        save(f"bea/{t}_VA.csv", z.read(va))


def usaspending():
    for kind, codes in AWARDS.items():
        body = {"scope": "place_of_performance", "geo_layer": "county", "geo_layer_filters": FIPS,
                "filters": {"time_period": [{"start_date": "2021-10-01", "end_date": "2022-09-30"}],
                            "award_type_codes": codes}}
        save(f"usa_{kind}.json", get(USA, json.dumps(body).encode(), {"Content-Type": "application/json"}))


def govfin():
    z = zipfile.ZipFile(io.BytesIO(get(GOVFIN)))
    dat = [n for n in z.namelist() if "FinEst" in n and n.endswith(".txt")][0]
    keep = [ln for ln in z.read(dat).decode("latin-1").splitlines(True) if ln[:12] in GOV_IDS]
    save("govunit22.txt", "".join(keep).encode("latin-1"))


def acs():
    for t in ACS:
        text = get(ACS_URL.format(t)).decode()
        lines = text.splitlines(True)
        keep = [lines[0]] + [ln for ln in lines[1:] if ln.split("|", 1)[0] in ACS_GEO]
        save(f"acs/{t}.dat", "".join(keep).encode())


def owners():
    cols = ("lrsn,gpin,owner,property_class_description,property_use,current_total_value,current_land_value,"
            "current_improvement_value,residential_finished_living,commercial_building_area")
    url = f"{ASSESS}?$limit=200000&$select={cols}"
    a = pd.read_csv(io.BytesIO(get(url.replace("$", "%24"))), dtype=str)
    a["owner_type"] = a.owner.map(owner_type)
    # concentration of apartment ownership, by owner name, written without the names
    apt = a[a.property_use == "Apartment"].copy()
    apt["area"] = pd.to_numeric(apt.commercial_building_area, errors="coerce").fillna(0)
    by_acct = apt.groupby("lrsn").agg(owner=("owner", "first"), code=("property_class_description", "first"),
                                      area=("area", "sum"))
    lo = by_acct.code.str[:3].map({"401": 5, "402": 5, "403": 12, "404": 12}).fillna(49)
    by_acct["units"] = pd.concat([lo, (by_acct.area / 1000).round()], axis=1).max(axis=1)
    held = by_acct.groupby("owner").units.sum().sort_values(ascending=False)
    top = {f"top_{n}": round(float(held.iloc[:n].sum() / held.sum()), 4) for n in (5, 10, 20, 50)}
    top.update(apartment_units=int(held.sum()), owners=int(len(held)),
               method="units: the class minimum (5, 12 or 49) or building area / 1,000 sq ft, whichever is larger")
    save("owners_top.json", json.dumps(top, indent=1).encode())
    a = a.drop(columns=["owner"])
    save("owners.csv", a.to_csv(index=False).encode())
    print("   owner types:", dict(collections.Counter(a.owner_type)))


def main():
    os.makedirs(RAW, exist_ok=True)
    steps = {"bea": bea, "usaspending": usaspending, "govfin": govfin, "acs": acs, "owners": owners,
             "irs": lambda: save("irs22.csv", get(IRS)), "apa": lambda: save("apa22.xlsx", get(APA)),
             "nass": lambda: save("land0825.txt", get(NASS)), "cbp": lambda: save("cbp22co.zip", get(CBP)),
             "fhfa_land": lambda: save("fhfa_land.xlsx", get(FHFA_LAND)),
             "fred": lambda: [save(f"fred/{s}.csv", get(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={s}"))
                              for s in FRED],
             "fred_bonds": lambda: [save(f"fred/{s}.csv", get(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={s}"))
                                    for s in FRED_BONDS]}
    for name in sys.argv[1:] or steps:
        print(name)
        steps[name]()


if __name__ == "__main__":
    main()
