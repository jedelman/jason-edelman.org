"""Ghent: what it would take to bring the jobs close in.

Jason, 12-13: "Hmm. I'm wondering what it would take to bring the jobs close in... And eliminate street parking."

ghent_buses.py found half of the jobs Ghent's workers hold are more than 10 km away. This asks whether that is because
there are no jobs near Ghent, or because the jobs near Ghent are held by people who live far away, and what two moves
would add: homes on Ghent's lots for the people who work nearby, and the ground floors Ghent Streets' proposal opens.

  rings      jobs (LODES 2024 WAC) and resident workers (RAC) within 2 km and 5 km of Ghent's centre (its residents'
             mean position), by the 20 sectors LODES codes (CNS01-20, NAICS two-digit groups)
  who holds  for the jobs within 2 km and 5 km, where their holders live (LODES 2024 OD, main file: home and work both
             in Virginia), by distance band and by monthly earnings band (SE01 $1,250 or less, SE02 to $3,333, SE03 more)
  Ghent's    Ghent's workers by sector (RAC) and by the distance to their jobs, with earnings and the three broad
             industry groups (OD SI01 goods, SI02 trade, transport and utilities, SI03 other services)
  added      the ground floors street-smarts' Ghent proposal converts (data/ghent/proposal.json, Ghent Neighborhood
             League only), at the size of Norfolk's small establishments in each kind (County Business Patterns 2022,
             establishments under 20 employees, at class midpoints 2.5, 7 and 14.5: ours); and the people the infill
             model's lots in the pilot hold (pilots_norfolk.json)

Run from data/: python3 scripts/ghent_jobs.py   (needs raw/lodes24/va_rac_S000_JT00_2024.csv.gz)
"""
import collections, csv, gzip, json, math, os, sys
import numpy as np

DATA = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(DATA, "output")
sys.path.insert(0, os.path.join(DATA, "scripts"))
import ghent_buses as GB  # noqa: E402

SECTORS = {"CNS01": "agriculture", "CNS02": "mining", "CNS03": "utilities", "CNS04": "construction",
           "CNS05": "manufacturing", "CNS06": "wholesale", "CNS07": "retail", "CNS08": "transport and warehousing",
           "CNS09": "information", "CNS10": "finance and insurance", "CNS11": "real estate",
           "CNS12": "professional and technical", "CNS13": "management of companies", "CNS14": "administrative and support",
           "CNS15": "education", "CNS16": "health care and social assistance", "CNS17": "arts and recreation",
           "CNS18": "accommodation and food", "CNS19": "other services", "CNS20": "public administration"}
RINGS = (2.0, 5.0)
BANDS = [(0, 5), (5, 10), (10, 20), (20, 40), (40, 1e9)]
CBP = os.path.join(DATA, "raw/reach/cbp/cbp22co.txt")
KIND_NAICS = {"food": "722///", "retail": "44----", "services": "81----"}
MID = {"n<5": 2.5, "n5_9": 7, "n10_19": 14.5}


def band(km):
    for a, b in BANDS:
        if a <= km < b: return f"{a}-{b if b < 1e9 else ''} km"


def main():
    blocks, poly = GB.ghent_blocks()
    home = {b[0] for b in blocks}
    pts = [(b[1], b[2], b[3]) for b in blocks if b[3] > 0]
    P = sum(p for _, _, p in pts)
    cen = (sum(a * p for a, _, p in pts) / P, sum(b * p for _, b, p in pts) / P)
    LB = {r["block"]: (float(r["lat"]), float(r["lon"])) for r in csv.DictReader(open(os.path.join(DATA, "raw/lodes_blocks.csv")))}
    for r in csv.DictReader(open(os.path.join(DATA, "raw/census_blocks_2020.csv"))):
        LB.setdefault(r["GEOID"], (float(r["INTPTLAT"]), float(r["INTPTLON"])))
    km = lambda g: GB.dist(cen, LB[g]) / 1000 if g in LB else None
    # rings: jobs and resident workers by sector
    def read(path, key):
        tot = {r: collections.Counter() for r in RINGS}; ghent = collections.Counter()
        with gzip.open(path, "rt") as fh:
            for r in csv.DictReader(fh):
                g = r[key]; d = km(g)
                if d is None: continue
                for R in RINGS:
                    if d <= R:
                        for c in SECTORS: tot[R][c] += int(r[c])
                        tot[R]["all"] += int(r["C000"])
                if g in home:
                    for c in SECTORS: ghent[c] += int(r[c])
                    ghent["all"] += int(r["C000"])
        return tot, ghent
    wac, _ = read(os.path.join(DATA, "raw/lodes24/va_wac_S000_JT00_2024.csv.gz"), "w_geocode")
    rac, ghent_rac = read(os.path.join(DATA, "raw/lodes24/va_rac_S000_JT00_2024.csv.gz"), "h_geocode")
    rings = {}
    for R in RINGS:
        rings[f"within_{R:g}_km"] = {"jobs": wac[R]["all"], "resident_workers": rac[R]["all"],
                                     "jobs_per_resident_worker": round(wac[R]["all"] / rac[R]["all"], 2),
                                     "by_sector": {SECTORS[c]: {"jobs": wac[R][c], "resident_workers": rac[R][c],
                                                                "ratio": round(wac[R][c] / rac[R][c], 2) if rac[R][c] else None}
                                                   for c in sorted(SECTORS, key=lambda c: -wac[R][c])}}
    # who holds the near jobs, and where Ghent's workers go
    hold = {R: collections.Counter() for R in RINGS}
    hold_pay = {R: collections.defaultdict(collections.Counter) for R in RINGS}
    gh = collections.Counter(); gh_pay = collections.defaultdict(collections.Counter); gh_ind = collections.defaultdict(collections.Counter)
    with gzip.open(os.path.join(DATA, "raw/lodes24/va_od_main_JT00_2024.csv.gz"), "rt") as fh:
        for r in csv.DictReader(fh):
            w, h = r["w_geocode"], r["h_geocode"]
            dw = km(w)
            if dw is None: continue
            n = int(r["S000"])
            if dw <= RINGS[-1]:
                dh = km(h)
                if dh is None: continue
                for R in RINGS:
                    if dw <= R:
                        b = band(dh); hold[R][b] += n
                        for s in ("SE01", "SE02", "SE03"): hold_pay[R][b][s] += int(r[s])
            if h in home:
                b = band(dw); gh[b] += n
                for s in ("SE01", "SE02", "SE03"): gh_pay[b][s] += int(r[s])
                for s in ("SI01", "SI02", "SI03"): gh_ind[b][s] += int(r[s])
    PAY = {"SE01": "$1,250 a month or less", "SE02": "$1,251 to $3,333", "SE03": "more than $3,333"}
    IND = {"SI01": "goods-producing", "SI02": "trade, transport, utilities", "SI03": "all other services"}
    order = [band((a + min(b, a + 1)) / 2) for a, b in BANDS]
    holders = {}
    for R in RINGS:
        T = sum(hold[R].values())
        holders[f"jobs_within_{R:g}_km"] = {"jobs_in_the_od_file": T,
                                            "holders_living": {b: {"jobs": hold[R][b], "share": round(hold[R][b] / T, 3),
                                                                   "pay_share": {PAY[s]: round(hold_pay[R][b][s] / hold[R][b], 3) for s in PAY}}
                                                               for b in order}}
    G = sum(gh.values())
    ghent = {"workers_in_the_od_file": G, "by_sector_rac": {SECTORS[c]: ghent_rac[c] for c in sorted(SECTORS, key=lambda c: -ghent_rac[c])},
             "rac_workers": ghent_rac["all"],
             "jobs_by_distance": {b: {"jobs": gh[b], "share": round(gh[b] / G, 3),
                                      "pay_share": {PAY[s]: round(gh_pay[b][s] / gh[b], 3) for s in PAY},
                                      "industry_share": {IND[s]: round(gh_ind[b][s] / gh[b], 3) for s in IND}} for b in order}}
    # the ground floors the proposal opens, at Norfolk's small-establishment size
    cb = {}
    for r in csv.DictReader(open(CBP)):
        if r["fipstate"] == "51" and r["fipscty"] == "710" and r["naics"] in KIND_NAICS.values():
            ns = {k: int(r[k]) for k in MID}
            cb[r["naics"]] = {"establishments_under_20": sum(ns.values()),
                              "mean_size_at_midpoints": sum(ns[k] * MID[k] for k in MID) / sum(ns.values()),
                              "all_establishments": int(r["est"]), "employees": int(r["emp"])}
    prop = json.load(open("/home/user/street-smarts/data/ghent/proposal.json"))["parcels"] if os.path.exists("/home/user/street-smarts/data/ghent/proposal.json") else None
    added = None
    if prop:
        kinds = collections.Counter(v["kind"] for v in prop.values() if v["status"] == "converted")
        size = {k: cb[KIND_NAICS[k]]["mean_size_at_midpoints"] for k in kinds}
        added = {"ground_floors_converted": dict(kinds), "jobs_at_small_establishment_size": round(sum(kinds[k] * size[k] for k in kinds)),
                 "jobs_at_2_5_a_ground_floor": sum(kinds.values()) * 2.5, "size_used": {k: round(v, 1) for k, v in size.items()},
                 "cbp_norfolk_2022": {k: cb[v] for k, v in KIND_NAICS.items()}}
    pil = json.load(open(os.path.join(OUT, "pilots_norfolk.json")))["pilots"]["Ghent"]
    res = {"what": __doc__.split("\n\n")[0], "jason": "Hmm. I'm wondering what it would take to bring the jobs close in... And eliminate street parking.",
           "ghent_centre": [round(cen[0], 5), round(cen[1], 5)], "rings": rings, "who_holds_the_near_jobs": holders,
           "ghents_workers": ghent, "the_proposals_ground_floors": added,
           "the_infill_lots": {"acres": pil["lots_acres"], "people_at_five_floors": pil["room_on_lots_people"]},
           "sectors": "LODES Technical Document 8: CNS01-20 are NAICS sectors 11, 21, 22, 23, 31-33, 42, 44-45, 48-49, 51, 52, 53, 54, 55, 56, 61, 62, 71, 72, 81, 92",
           "limits": ["LODES counts jobs, not people; uniformed military are left out; the OD main file has only jobs whose holders live in Virginia.",
                      "Distances are straight lines from Ghent's centre.",
                      "Ground-floor jobs use Norfolk's small establishments at class midpoints, not a survey of shops like these."]}
    json.dump(res, open(os.path.join(OUT, "ghent_jobs.json"), "w"), indent=1)
    print(json.dumps({k: res[k] for k in ("rings",)}, indent=1)[:3500])
    print(json.dumps(holders, indent=1)); print(json.dumps(ghent, indent=1)[:3000]); print(json.dumps(added, indent=1))


if __name__ == "__main__":
    main()
