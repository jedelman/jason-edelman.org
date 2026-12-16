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
    G = goods(J["people_virginia_part"])
    out = {"what": __doc__.split("\n")[0], "rules": __doc__, "sources": SRC, "goods": G, "jobs": J}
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
    for g, rs in J["watch"].items():
        print(f"  {g}: " + "; ".join(f"{r['naics']} {r['short_of_peers']:+,.0f}" for r in rs))


if __name__ == "__main__":
    main()
