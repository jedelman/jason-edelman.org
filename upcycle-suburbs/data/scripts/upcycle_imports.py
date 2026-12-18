"""Import replacement: what the region buys from elsewhere, and which of it a region this size usually makes for itself.

Jason, 12-16: "We import jobs by exporting goods and services in logistics. But what about the jobs we export by
importing goods? I'm thinking, what is this region importing, and what imports can we feasibly replace? We're
surrounded by agricultural powerhouses that are going to waste... but what about manufacturing or even design?"

Every figure below was read in its source (SRC); arithmetic on them is ours.

  goods     FAF 5.7.1 (BTS and ORNL, Freight Analysis Framework), 2024, current dollars, zone 512, the Virginia part of
            the Virginia Beach-Norfolk freight area. In: goods shipped into the zone from the rest of the US, plus
            goods from abroad whose last US stop is the zone. Out: goods shipped from the zone to the rest of the US,
            plus goods leaving the zone for abroad. Within: goods shipped from the zone to the zone. Goods that land at
            the port and go straight on elsewhere are counted neither in nor out. FAF counts every shipment that passes
            a warehouse, terminal or distribution centre in the zone as arriving there, and again as leaving, so for
            goods that pass through (fuel, mixed freight, retail stock) "in" overstates what the region uses; "in less
            out" is the closer measure. FAF's dictionary: an import's domestic origin is where it enters the US and
            its destination where its US leg ends; an export's origin is where its US leg begins. Per resident: the
            metro's Virginia counties, 2022.
  jobs      County Business Patterns 2022 (Census Bureau): private employers' jobs (no government, no uniformed
            military, no farms, no self-employed), metro by metro, by industry (NAICS). Peers: the 20 other metros of
            1.2 to 2.5 million people (Census Bureau estimates, 2022). For each industry, the jobs a resident in the
            median peer against Hampton Roads; the gap is that difference times the region's people. A gap means a
            metro this size usually keeps these jobs at home and this one doesn't (or its government does the work).
  adults    ACS 2024 1-year, table B23025: adults 16 and over who hold a civilian job or serve in the armed forces.
  farms     USDA NASS, 2022 Census of Agriculture, county rows: what the farms around the region sell. The ring is 28
            counties: the region's ten farming localities (Chesapeake, Suffolk, Virginia Beach, Isle of Wight,
            Southampton, Surry, James City, York, Gloucester, Mathews), the Eastern Shore (Accomack, Northampton) and
            16 counties of northeastern North Carolina (Currituck, Camden, Pasquotank, Perquimans, Chowan, Gates,
            Hertford, Bertie, Northampton, Halifax, Washington, Tyrrell, Hyde, Dare, Martin, Pitt). The census
            withholds a county's figure where it would reveal one farm ("(D)"), so sums by commodity are lower bounds.
            The region's other cities report no column of their own.
  eating    USDA ERS: Virginia's food sales a person (2025, all purchasers, with taxes and tips) and the farm share of
            the food dollar (2025: 18.9 cents at home, 7.5 cents away), as the region's spending that reaches a farm
            anywhere. Illustrative: the farm share is for food produced in the US.
  size      the in-place model's local-serving industries (upcycle_in_place.py: retail, education, health care,
            arts, food and lodging, other services), private jobs a resident, by metro size.

Fetch (once; about 400 MB down, 80 MB kept): python3 -I scripts/upcycle_imports.py --fetch
From data/:  python3 -I scripts/upcycle_imports.py   -> output/upcycle_imports.json
"""
import csv
import collections
import io
import json
import os
import statistics as st
import sys
import urllib.request
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.dirname(HERE)
RAW = os.path.join(DATA, "raw", "imports")

SRC = {
    "faf_5_7_1": "https://faf.ornl.gov/faf5/Data/Download_Files/FAF5.7.1_2018-2024.zip",
    "faf_dictionary": "https://faf.ornl.gov/faf5/data/FAF5_metadata.xlsx",
    "cbp_2022_msa": "https://www2.census.gov/programs-surveys/cbp/datasets/2022/cbp22msa.zip",
    "cbp_2022_us": "https://www2.census.gov/programs-surveys/cbp/datasets/2022/cbp22us.zip",
    "cbsa_pop": "https://www2.census.gov/programs-surveys/popest/datasets/2020-2023/metro/totals/cbsa-est2023-alldata.csv",
    "us_pop": "https://www2.census.gov/programs-surveys/popest/datasets/2020-2024/state/totals/NST-EST2024-ALLDATA.csv",
    "nass_census_2022": "https://www.nass.usda.gov/sites/default/files/datasets/qs.census2022.txt.gz",
    "ers_state_food_sales": "https://www.ers.usda.gov/media/5208/state-food-sales-per-capita-with-taxes-and-tips-for-all-"
                            "purchasers.csv",
    "ers_food_dollar": "https://www.ers.usda.gov/data-products/food-dollar/summary-findings",
    "acs_2024_b23025": "https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/data/1YRData/"
                       "acsdt1y2024-b23025.dat",
}
ZONE, HR = "512", "47260"
YEAR = "2024"
GROUPS = {
    "food and drink": ["01", "02", "03", "04", "05", "06", "07", "08"],
    "building materials": ["10", "11", "12", "26", "31", "32", "33"],
    "cars and fuel": ["17", "18", "19", "36"],
    "made far away (pharma, textiles, machinery, electronics, instruments)": ["21", "30", "34", "35", "38"],
    "mixed freight (retail and parcel stock)": ["43"],
}
SECTOR = {"31": "making things", "32": "making things", "33": "making things", "42": "wholesale", "48": "moving goods",
          "49": "moving goods", "51": "information", "52": "finance and insurance", "53": "real estate",
          "54": "professional services", "55": "headquarters", "56": "office support", "61": "education",
          "62": "health and care", "71": "arts", "72": "food and lodging", "81": "other services", "44": "retail",
          "45": "retail", "23": "building", "22": "utilities", "21": "mining", "11": "farming support"}
RING = [("VA", "550", "Chesapeake", "region"), ("VA", "800", "Suffolk", "region"), ("VA", "810", "Virginia Beach", "region"),
        ("VA", "093", "Isle of Wight", "region"), ("VA", "175", "Southampton", "region"), ("VA", "181", "Surry", "region"),
        ("VA", "095", "James City", "region"), ("VA", "199", "York", "region"), ("VA", "073", "Gloucester", "region"),
        ("VA", "115", "Mathews", "region"), ("VA", "001", "Accomack", "Eastern Shore"),
        ("VA", "131", "Northampton, VA", "Eastern Shore"), ("NC", "053", "Currituck", "NE North Carolina"),
        ("NC", "029", "Camden", "NE North Carolina"), ("NC", "139", "Pasquotank", "NE North Carolina"),
        ("NC", "143", "Perquimans", "NE North Carolina"), ("NC", "041", "Chowan", "NE North Carolina"),
        ("NC", "073", "Gates", "NE North Carolina"), ("NC", "091", "Hertford", "NE North Carolina"),
        ("NC", "015", "Bertie", "NE North Carolina"), ("NC", "131", "Northampton, NC", "NE North Carolina"),
        ("NC", "083", "Halifax, NC", "NE North Carolina"), ("NC", "187", "Washington, NC", "NE North Carolina"),
        ("NC", "177", "Tyrrell", "NE North Carolina"), ("NC", "095", "Hyde", "NE North Carolina"),
        ("NC", "055", "Dare", "NE North Carolina"), ("NC", "117", "Martin", "NE North Carolina"),
        ("NC", "147", "Pitt", "NE North Carolina")]
CENSUS_ITEMS = {
    "farms": "FARM OPERATIONS - NUMBER OF OPERATIONS", "acres": "FARM OPERATIONS - ACRES OPERATED",
    "cropland": "AG LAND, CROPLAND - ACRES", "sales": "COMMODITY TOTALS - SALES, MEASURED IN $",
    "grains and oilseeds": "GRAIN - SALES, MEASURED IN $",
    "vegetables": "VEGETABLE TOTALS, INCL SEEDS & TRANSPLANTS, IN THE OPEN - SALES, MEASURED IN $",
    "fruit and nuts": "FRUIT & TREE NUT TOTALS - SALES, MEASURED IN $",
    "nursery": "HORTICULTURE TOTALS, (EXCL CUT TREES & VEGETABLE SEEDS & TRANSPLANTS) - SALES, MEASURED IN $",
    "cotton": "COTTON, LINT & SEED - SALES, MEASURED IN $", "tobacco": "TOBACCO - SALES, MEASURED IN $",
    "other field crops and hay (peanuts)": "FIELD CROPS, OTHER, INCL HAY - SALES, MEASURED IN $",
    "hogs": "HOGS - SALES, MEASURED IN $", "poultry and eggs": "POULTRY TOTALS, INCL EGGS - SALES, MEASURED IN $",
    "cattle": "CATTLE, INCL CALVES - SALES, MEASURED IN $", "milk": "MILK - SALES, MEASURED IN $",
    "aquaculture": "AQUACULTURE TOTALS - SALES & DISTRIBUTION, MEASURED IN $",
    "peanut acres": "PEANUTS - ACRES HARVESTED",
    "sold direct to people": "COMMODITY TOTALS, INCL VALUE-ADDED, RETAIL, DIRECTLY MARKETED, HUMAN CONSUMPTION - SALES, "
                             "MEASURED IN $",
    "sold to local shops, institutions and food hubs": "COMMODITY TOTALS, INCL VALUE-ADDED, WHOLESALE, DIRECT TO RETAILERS & "
                             "INSTITUTIONS & FOOD HUBS, LOCAL OR REGIONALLY BRANDED PRODUCTS, HUMAN CONSUMPTION - SALES, MEASURED IN $",
}
FOOD_A_PERSON_VA_2025 = {"at_home": 3073.74, "away": 3653.47}     # ERS, state food sales a person, Virginia, 2025
FARM_SHARE_2025 = {"at_home": 0.189, "away": 0.075}              # ERS food dollar, summary findings, 2025
LOCAL = ["44----", "61----", "62----", "71----", "72----", "81----"]
SIZES = [(0.5e6, 1.2e6), (1.2e6, 2.5e6), (2.5e6, 4.5e6), (4.5e6, 10e6), (10e6, 30e6)]
WATCH = {
    "design": ["541310", "541320", "541330", "541340", "541410", "541420", "541430", "541490", "5418//"],
    "building components": ["3212//", "3219//", "3272//", "3273//", "3323//", "3327//", "3329//", "3334//", "3371//",
                            "3372//", "3353//", "3359//"],
    "builders": ["2361//", "2362//", "2381//", "2382//", "2383//", "2389//"],
    "food": ["3113//", "3114//", "3115//", "3116//", "3117//", "3118//", "3119//", "4244//", "4248//"],
}


def fetch():
    os.makedirs(RAW, exist_ok=True)
    ua = {"User-Agent": "research-fetch/0.1"}

    def get(url):
        return urllib.request.urlopen(urllib.request.Request(url, headers=ua), timeout=600).read()

    z = zipfile.ZipFile(io.BytesIO(get(SRC["faf_5_7_1"])))
    csvname = next(n for n in z.namelist() if n.lower().endswith(".csv"))
    with z.open(csvname) as f, open(os.path.join(RAW, "faf_512.csv"), "w", newline="") as out:
        rd = csv.reader(io.TextIOWrapper(f, encoding="utf-8"))
        head = next(rd)
        w = csv.writer(out)
        w.writerow(head)
        i, j = head.index("dms_orig"), head.index("dms_dest")
        for r in rd:
            if r[i] == ZONE or r[j] == ZONE:
                w.writerow(r)
    meta = next((n for n in z.namelist() if n.lower().endswith(".xlsx") and "meta" in n.lower()), None)
    if meta:
        open(os.path.join(RAW, os.path.basename(meta)), "wb").write(z.read(meta))
    for k, name in (("cbp_2022_msa", "cbp22msa.txt"), ("cbp_2022_us", "cbp22us.txt")):
        zz = zipfile.ZipFile(io.BytesIO(get(SRC[k])))
        open(os.path.join(RAW, name), "wb").write(zz.read(next(n for n in zz.namelist() if n.endswith(".txt"))))
    open(os.path.join(RAW, "cbsa_pop.csv"), "wb").write(get(SRC["cbsa_pop"]))
    open(os.path.join(RAW, "b23025.dat"), "wb").write(get(SRC["acs_2024_b23025"]))
    import gzip
    with urllib.request.urlopen(urllib.request.Request(SRC["nass_census_2022"], headers=ua), timeout=1800) as resp:
        census_filter(io.TextIOWrapper(gzip.GzipFile(fileobj=resp), encoding="utf-8"),
                      os.path.join(RAW, "census2022_ring.tsv"))


def census_filter(lines, out_path):
    """Keep the 2022 county totals for the ring and the items above (the bulk file is tab-separated)."""
    want = {(st_, c) for st_, c, _, _ in RING}
    inv = {v: k for k, v in CENSUS_ITEMS.items()}
    rd = csv.reader(lines, delimiter="\t", quoting=csv.QUOTE_NONE)
    head = next(rd)
    ix = {k: i for i, k in enumerate(head)}
    with open(out_path, "w", newline="") as f:
        w = csv.writer(f, delimiter="\t")
        w.writerow(["state", "county", "item", "value"])
        for r in rd:
            if r[ix["SHORT_DESC"]] in inv and r[ix["DOMAIN_DESC"]] == "TOTAL" and r[ix["YEAR"]] == "2022" \
                    and r[ix["AGG_LEVEL_DESC"]] == "COUNTY" and (r[ix["STATE_ALPHA"]], r[ix["COUNTY_ANSI"]]) in want:
                w.writerow([r[ix["STATE_ALPHA"]], r[ix["COUNTY_ANSI"]], inv[r[ix["SHORT_DESC"]]], r[ix["VALUE"]].strip()])


def farms(people):
    V = collections.defaultdict(dict)
    for r in csv.DictReader(open(os.path.join(RAW, "census2022_ring.tsv")), delimiter="\t"):
        V[(r["state"], r["county"])][r["item"]] = r["value"]

    def num(x):
        x = (x or "").replace(",", "")
        return float(x) if x.replace(".", "").isdigit() else None

    counties, tot = [], collections.Counter()
    withheld = collections.Counter()
    for st_, c, name, part in RING:
        d = V[(st_, c)]
        row = {"county": name, "part": part}
        for k in CENSUS_ITEMS:
            v = num(d.get(k))
            row[k] = v
            if v is not None:
                tot[k] += v
            elif d.get(k, "").strip() == "(D)":
                withheld[k] += 1
        counties.append(row)
    parts = {}
    for part in ("region", "Eastern Shore", "NE North Carolina"):
        sel = [r for r in counties if r["part"] == part]
        parts[part] = {"counties": len(sel), "sales": sum(r["sales"] or 0 for r in sel), "acres": sum(r["acres"] or 0 for r in sel)}
    sales = tot["sales"]
    by = {k: {"sales": tot[k], "share_of_sales": tot[k] / sales, "counties_withheld": withheld[k]}
          for k in CENSUS_ITEMS if k not in ("farms", "acres", "cropland", "sales", "peanut acres")}
    eat_a_person = sum(FOOD_A_PERSON_VA_2025.values())
    to_farms_a_person = sum(FOOD_A_PERSON_VA_2025[k] * FARM_SHARE_2025[k] for k in FARM_SHARE_2025)
    return {"ring": {"farms": tot["farms"], "acres": tot["acres"], "cropland": tot["cropland"], "sales": sales,
                     "peanut_acres": tot["peanut acres"], "sales_withheld_counties": withheld["sales"],
                     "food_for_people_nearby_lower_bound": tot["vegetables"] + tot["fruit and nuts"],
                     "by_commodity": by, "parts": parts},
            "eating": {"people": people, "food_a_person": eat_a_person, "food": eat_a_person * people,
                       "to_farms_a_person": to_farms_a_person, "to_farms": to_farms_a_person * people,
                       "ring_sales_over_what_eaters_pay_farms": sales / (to_farms_a_person * people)},
            "counties": counties}


def goods(people):
    names = json.load(open(os.path.join(RAW, "FAF5_metadata.json")))["Commodity (SCTG2)"]
    c = collections.defaultdict(lambda: collections.Counter())
    for r in csv.DictReader(open(os.path.join(RAW, "faf_512.csv"))):
        v = float(r[f"current_value_{YEAR}"])            # $ million
        o, d, t, k = r["dms_orig"], r["dms_dest"], r["trade_type"], r["sctg2"]
        if t == "1":
            if o == ZONE and d == ZONE:
                c[k]["within"] += v
            elif d == ZONE:
                c[k]["in_us"] += v
            elif o == ZONE:
                c[k]["out_us"] += v
        elif t == "2" and d == ZONE:
            c[k]["in_abroad"] += v
        elif t == "3" and o == ZONE:
            c[k]["out_abroad"] += v
    rows = []
    for k in sorted(c):
        x = c[k]
        inn, out = x["in_us"] + x["in_abroad"], x["out_us"] + x["out_abroad"]
        rows.append({"sctg": k, "name": names.get(k, k), "in_from_us": x["in_us"], "in_from_abroad": x["in_abroad"],
                     "within": x["within"], "out_to_us": x["out_us"], "out_abroad": x["out_abroad"], "in": inn, "out": out,
                     "in_less_out": inn - out, "in_less_out_a_resident": (inn - out) * 1e6 / people,
                     "within_share_of_what_arrives_or_stays": x["within"] / (x["within"] + inn) if x["within"] + inn else None})
    tot = {f: sum(r[f] for r in rows) for f in ("in_from_us", "in_from_abroad", "within", "out_to_us", "out_abroad", "in", "out")}
    groups = {}
    for g, ks in GROUPS.items():
        sel = [r for r in rows if r["sctg"] in ks]
        inn, out, within = (sum(r[f] for r in sel) for f in ("in", "out", "within"))
        groups[g] = {"sctg": ks, "in": inn, "out": out, "within": within, "in_less_out": inn - out,
                     "in_a_resident": inn * 1e6 / people, "in_less_out_a_resident": (inn - out) * 1e6 / people}
    return {"unit": f"$ million, {YEAR}, current", "people": people, "totals": tot, "groups": groups,
            "by_commodity": sorted(rows, key=lambda r: -r["in_less_out"])}


def jobs():
    P, name = {}, {}
    va = 0
    for r in csv.DictReader(open(os.path.join(RAW, "cbsa_pop.csv"), encoding="latin-1")):
        if r["LSAD"] == "Metropolitan Statistical Area":
            P[r["CBSA"]], name[r["CBSA"]] = int(r["POPESTIMATE2022"]), r["NAME"]
        elif r["CBSA"] == HR and r["STCOU"].startswith("51"):
            va += int(r["POPESTIMATE2022"])
    E = collections.defaultdict(dict)
    for r in csv.DictReader(open(os.path.join(RAW, "cbp22msa.txt"))):
        E[r["msa"]][r["naics"]] = int(r["emp"])
    US = {r["naics"]: int(r["emp"]) for r in csv.DictReader(open(os.path.join(RAW, "cbp22us.txt"))) if r["lfo"] == "-"}
    us_pop = 334_017_321                                  # Census Bureau, July 1 2022 (Vintage 2024, NST-EST2024)
    pop = P[HR]
    peers = sorted((m for m in E if m in P and 1.2e6 <= P[m] < 2.5e6 and m != HR), key=lambda m: -P[m])

    def row(code):
        per = [E[m].get(code, 0) / P[m] for m in peers]
        med, hr = st.median(per), E[HR].get(code, 0) / pop
        us = US.get(code, 0) / us_pop
        return {"naics": code.rstrip("/-"), "hr_jobs": E[HR].get(code, 0), "hr_a_thousand": hr * 1e3,
                "peer_median_a_thousand": med * 1e3, "us_a_thousand": us * 1e3, "short_of_peers": (med - hr) * pop,
                "short_of_us_rate": (us - hr) * pop}

    three = [row(c) for c in sorted({k for m in peers for k in E[m] if k[3:] == "///" and k[:3].isdigit()})]
    three.sort(key=lambda r: -r["short_of_peers"])
    A = {}
    for r in csv.DictReader(open(os.path.join(RAW, "b23025.dat")), delimiter="|"):
        g = r["GEO_ID"]
        if g.startswith("310M") and "US" in g:
            A[g.split("US")[1]] = (int(r["B23025_E001"]), int(r["B23025_E004"]), int(r["B23025_E006"]))
    ap = [m for m in peers if m in A]
    adults = {"hr_adults": A[HR][0], "hr_civilian_employed": A[HR][1], "hr_armed_forces": A[HR][2],
              "hr_civilian_employed_share": A[HR][1] / A[HR][0], "hr_armed_forces_share": A[HR][2] / A[HR][0],
              "hr_working_share": (A[HR][1] + A[HR][2]) / A[HR][0],
              "peer_median_civilian_employed_share": st.median(A[m][1] / A[m][0] for m in ap),
              "peer_median_armed_forces_share": st.median(A[m][2] / A[m][0] for m in ap),
              "peer_median_working_share": st.median((A[m][1] + A[m][2]) / A[m][0] for m in ap)}
    size = []
    for lo, hi in SIZES:
        ms = [m for m in E if m in P and lo <= P[m] < hi and E[m].get("------")]
        loc = [sum(E[m].get(k, 0) for k in LOCAL) / P[m] for m in ms]
        size.append({"people": [lo, hi], "metros": len(ms), "local_serving_a_resident_median": st.median(loc),
                     "local_serving_a_resident_quartiles": st.quantiles(loc, n=4) if len(loc) > 3 else loc,
                     "private_jobs_a_resident_median": st.median(E[m]["------"] / P[m] for m in ms)})
    tot_med = st.median(E[m]["------"] / P[m] for m in peers)
    sectors = collections.defaultdict(lambda: {"short": 0.0, "above": 0.0, "industries_short": []})
    for r in three:
        s2 = SECTOR.get(r["naics"][:2], r["naics"][:2])
        if r["short_of_peers"] > 0:
            sectors[s2]["short"] += r["short_of_peers"]
            sectors[s2]["industries_short"].append(r["naics"])
        else:
            sectors[s2]["above"] -= r["short_of_peers"]
    return {"people": pop, "people_virginia_part": va, "peers": [name[m] for m in peers],
            "private_jobs": {"hr": E[HR]["------"], "hr_a_resident": E[HR]["------"] / pop,
                             "peer_median_a_resident": tot_med, "short_of_peers": (tot_med - E[HR]["------"] / pop) * pop},
            "local_serving": {"hr_a_resident": sum(E[HR].get(k, 0) for k in LOCAL) / pop, "by_size": size},
            "adults": adults, "industries": three, "sectors": dict(sectors), "watch": {g: [row(c) for c in cs] for g, cs in WATCH.items()}}


def main():
    if "--fetch" in sys.argv:
        fetch()
    J = jobs()
    if "--census-from" in sys.argv:
        census_filter(open(sys.argv[sys.argv.index("--census-from") + 1], encoding="utf-8"),
                      os.path.join(RAW, "census2022_ring.tsv"))
    G = goods(J["people_virginia_part"])
    Fm = farms(J["people"])
    out = {"what": __doc__.split("\n")[0], "rules": __doc__, "sources": SRC, "goods": G, "jobs": J, "farms": Fm}
    json.dump(out, open(os.path.join(DATA, "output", "upcycle_imports.json"), "w"), indent=1)
    t = G["totals"]
    print(f"goods {YEAR} ($M): in {t['in']:,.0f} (abroad {t['in_from_abroad']:,.0f}), within {t['within']:,.0f}, "
          f"out {t['out']:,.0f} (abroad {t['out_abroad']:,.0f}); people {G['people']:,}")
    for g, x in G["groups"].items():
        print(f"  {g[:44]:44s} in {x['in']:7,.0f} out {x['out']:7,.0f} within {x['within']:7,.0f} "
              f"in-out {x['in_less_out']:7,.0f} = ${x['in_less_out_a_resident']:6,.0f}/resident")
    print("  largest in-less-out:", "; ".join(f"{r['name']} {r['in_less_out']:,.0f}" for r in G["by_commodity"][:12]))
    pj, a = J["private_jobs"], J["adults"]
    print(f"private jobs/resident HR {pj['hr_a_resident']:.3f} vs peer median {pj['peer_median_a_resident']:.3f}: "
          f"short {pj['short_of_peers']:,.0f}")
    print(f"adults working: HR civilian {a['hr_civilian_employed_share']:.3f} + armed {a['hr_armed_forces_share']:.3f} = "
          f"{a['hr_working_share']:.3f}; peers {a['peer_median_civilian_employed_share']:.3f} + "
          f"{a['peer_median_armed_forces_share']:.3f} = {a['peer_median_working_share']:.3f}")
    for s in J["local_serving"]["by_size"]:
        print(f"  local-serving private jobs/resident, {s['people'][0]/1e6:.1f}-{s['people'][1]/1e6:.0f}M "
              f"({s['metros']}): {s['local_serving_a_resident_median']:.3f}")
    print("  HR", round(J["local_serving"]["hr_a_resident"], 3))
    print("short of peers:", "; ".join(f"{r['naics']} {r['short_of_peers']:,.0f}" for r in J["industries"][:18]))
    print("above peers:", "; ".join(f"{r['naics']} {-r['short_of_peers']:,.0f}" for r in J["industries"][::-1][:8]))
    for k, v in sorted(J["sectors"].items(), key=lambda kv: -kv[1]["short"]):
        print(f"  {k:24s} short {v['short']:8,.0f}  above {v['above']:8,.0f}")
    R, Ea = Fm["ring"], Fm["eating"]
    print(f"ring: {R['farms']:,.0f} farms, {R['acres']:,.0f} acres, sales ${R['sales']/1e6:,.1f}M "
          f"(withheld counties {R['sales_withheld_counties']}); vegetables+fruit >= ${R['food_for_people_nearby_lower_bound']/1e6:,.1f}M")
    for k, v in sorted(R["by_commodity"].items(), key=lambda kv: -kv[1]["sales"]):
        print(f"  {k:48s} ${v['sales']/1e6:7.1f}M {v['share_of_sales']:6.1%} (withheld {v['counties_withheld']})")
    print("  parts:", {k: (round(v['sales']/1e6, 1), round(v['acres'])) for k, v in R["parts"].items()})
    print(f"eating: ${Ea['food_a_person']:,.0f}/person, region ${Ea['food']/1e9:.2f}B; to farms ${Ea['to_farms_a_person']:,.0f}/person"
          f" = ${Ea['to_farms']/1e9:.2f}B; ring sales / that = {Ea['ring_sales_over_what_eaters_pay_farms']:.1f}x")
    for g, rs in J["watch"].items():
        print(f"  {g}: " + "; ".join(f"{r['naics']} {r['short_of_peers']:+,.0f}" for r in rs))


if __name__ == "__main__":
    main()
