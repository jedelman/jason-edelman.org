"""Pharmacies: every counter, who runs it, and how many people it takes to keep one open.

Jason (12-12): "Yep, let's get pharmacies settled. There's a weird disproportionate effect because a lot of poverty
businesses and convenience stores have a pharmacy arm - think Walmart/Walgreens and rite aid - which makes it difficult
for independent pharmacies to survive. In Barcelona there were boutique pharmacies every 300m or so on a 60sqm
footprint"

Why pharmacies need settling: they decide how many people have to move in the Norfolk infill model (density_cars.py),
and the car test split. Counties with fewer cars keep half again as many pharmacies per person, but within a state or a
metro the gap vanishes. Two things could be behind that, and County Business Patterns can't tell them apart: it counts a
pharmacy only when pharmacy is its main business (NAICS 446110), so a counter inside a Walmart, a Kroger or a Costco is
counted as the store, not as a pharmacy. Where people drive, more of the counters may sit inside big stores, and the
census would then undercount pharmacies most where cars are most.

So this counts every counter. The sources:
  - Medicare's monthly drug-plan network files (CMS, "Monthly Prescription Drug Plan Formulary and Pharmacy Network
    Information"): every pharmacy that some Part D plan lists, by its NPI and ZIP. A pharmacy that is open and fills
    prescriptions is on them; a closed one drops off. June 2022 (County Business Patterns' year) and November 2026.
  - The federal provider registry (NPPES, November 2026): the name, codes and status for each of those numbers.
Kept: numbers whose main registry code is a pharmacy a person can walk into (community/retail, general, compounding or
clinic pharmacy), not mail order, long-term care, specialty, infusion, nuclear or institutional, and not names that are
mail or specialty services.

Who runs it, from the name (rules, ours):
  - counter in a store: a supermarket, warehouse club or general-merchandise chain (Walmart, Sam's, Costco, Kroger and
    its banners, Publix, Safeway and Albertsons' banners, H-E-B, Hy-Vee, Meijer, Giant, Wegmans, Food Lion and others);
  - drugstore chain: Walgreens and Duane Reade, every CVS company, Rite Aid's companies and the chains it bought, and
    other names with four or more counters;
  - health system: a hospital, clinic or health plan's pharmacy (Kaiser, Genoa, university and medical centres);
  - independent: a name with one to three counters.
A name is the legal name as registered; a company with a separate legal name per store would be miscounted as
independents (CVS and Rite Aid do this, and are caught by name; others may not be).

What it reports:
  1. counters per 100,000 residents by county density band, for each kind of operator, beside County Business
     Patterns' pharmacy count;
  2. the car test (density_cars.py's fits) on every counter and on each kind of operator;
  3. which counters closed between June 2022 and November 2026, by kind and density;
  4. the walk threshold on every counter, and a viability file with it for infill_norfolk.py (VIAB=).

    python3 -I data/scripts/density_pharmacies.py       # writes data/output/density_pharmacies.json
"""
import collections, csv, json, os, re, sys
import numpy as np
import pandas as pd
import statsmodels.api as sm

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import density_measure as D
import density_cars as DC
import density_viability as DV

DATA = os.path.join(HERE, "..")
RAW = os.path.join(DATA, "raw", "density", "nppes")
OUT = os.path.join(DATA, "output", "density_pharmacies.json")

WALK_IN = {"3336C0003X", "333600000X", "3336C0004X", "3336C0002X"}      # community/retail, general, compounding, clinic
NOT_STOREFRONT = re.compile(r"PILLPACK|ACCREDO|CENTERWELL|OPTUM|EXPRESS SCRIPTS|CAREMARK|OMNICARE|PHARMERICA|ONCOLOGY|"
                            r"BIOSCRIP|SOLEO|AMAZON|MAIL ORDER|MAIL SERVICE|INFUSION|SPECIALTY|NUCLEAR|LONG TERM CARE|"
                            r"INSTITUTIONAL|HOME HEALTH")
DRUG_CHAIN = re.compile(r"WALGREEN|DUANE READE|\bCVS\b|HOOK ?SUPER ?X|LONGS DRUG|GARFIELD BEACH|RITE AID|THRIFTY PAYLESS|"
                        r"THRIFTY DRUG|MAXI DRUG|ECKERD|THRIFT DRUG|GENOVESE|PERRY DRUG|HARCO|KERR DRUG|BARTELL|"
                        r"DISCOUNT DRUG MART|MARC GLASSMAN|KPH HEALTHCARE|DRUG FAIR|LANE DRUG")
IN_STORE = re.compile(r"WAL ?MART|SAMS EAST|SAMS WEST|SAMS CLUB|COSTCO|BJS WHOLESALE|TARGET CORP|KMART|SHOPKO|FREDS|MEIJER|"
                      r"KROGER|DILLON COMPANIES|SMITHS FOOD|FRED MEYER|HARRIS TEETER|RALPHS|KING SOOPERS|FRYS FOOD|"
                      r"QUALITY FOOD CENTERS|ROUNDYS|MARIANOS|PUBLIX|SAFEWAY|ALBERTSONS|VONS|ACME MARKETS|NAI SATURN|"
                      r"AMERICAN DRUG STORES|JEWEL|SHAWS|STAR MARKET|RANDALLS|TOM THUMB|UNITED SUPERMARKETS|"
                      r"CARR ?GOTTSTEIN|LUCKY STORES|\bHEB\b|H E B|HY ?VEE|GIANT OF MARYLAND|GIANT COMPANY|GIANT EAGLE|"
                      r"RISER FOODS|STOP ?(AND )?SHOP|WEIS MARKETS|INGLES|BROOKSHIRE|WINN ?DIXIE|SOUTHEASTERN GROCERS|"
                      r"BI ?LO|HANNAFORD|FOOD LION|WEGMANS|SHOP ?RITE|PATHMARK|GREAT ATLANTIC|WALDBAUM|TOPS MARKETS|"
                      r"MARTINS FOODS|K ?VA ?T FOOD|HARPS FOOD|COBORNS|BRUNOS|BIG Y|RIDLEYS|FAMILY FARE|SPARTAN ?NASH|"
                      r"SOUTHERN FAMILY MARKETS|MINYARD|GOLUB|PRICE CHOPPER|RALEYS|SUPERVALU|CUB FOODS|SCHNUCK|DIERBERG|"
                      r"FAREWAY|LOWES FOODS|DEMOULAS|MARKET BASKET|STATER BROS|SAVE MART|WINCO|BASHAS|FOOD CITY|"
                      r"PIGGLY WIGGLY|SUPERMARKET|SUPER MARKET|GROCERY|GROCERS|FOOD STORES|FOOD CENTERS|FOOD MARKETS")
HEALTH = re.compile(r"KAISER|GENOA|AIDS HEALTHCARE|HOSPITAL|HEALTH SYSTEM|MEDICAL CENTER|UNIVERSITY|CLINIC|HEALTH CENTER|"
                    r"HEALTH NETWORK|HEALTH SERVICES|HEALTHCARE|HEALTH CARE|COMMUNITY HEALTH|REGIONAL HEALTH|"
                    r"PHARMACY SERVICES")
DROP = re.compile(r"\b(INC|LLC|L L C|LP|L P|LTD|CORP|CORPORATION|CO|COMPANY|THE|OF|AND|DBA|PLLC|PC|PA)\b")
GENERIC = {"", "PHARMACY", "DRUG", "DRUGS", "APOTHECARY", "RX", "DRUG STORE", "PHARMACIES"}
KINDS = ["counter in a store", "drugstore chain", "health system", "independent", "unknown"]
BAND_NAMES = ["under 250", "250-500", "500-1,000", "1,000-2,000", "2,000-4,000", "4,000-8,000", "8,000-16,000",
              "16,000 and up"]


def norm(s):
    return re.sub(r"\s+", " ", re.sub(r"[^A-Z0-9 ]", " ", (s or "").upper().replace("&", " AND "))).strip()


def family(legal):
    return re.sub(r"\s+", " ", DROP.sub(" ", norm(legal))).strip()


def load():
    reg = {}
    with open(os.path.join(RAW, "registry_network.csv")) as f:
        for r in csv.DictReader(f):
            reg[r["npi"]] = r
    nets = {}
    for tag in ("2022-06", "2026-11"):
        n = {}
        with open(os.path.join(RAW, f"network_{tag}.csv")) as f:
            for r in csv.DictReader(f):
                n[r["npi"][-10:]] = dict(zip5=r["zip5"], plans=int(r["plans"]))
        nets[tag] = n
    return reg, nets


def classify(reg, net):
    """Each network number: walk-in or not, and who runs it. Families are counted on this list's walk-in counters."""
    rows = {}
    for npi, v in net.items():
        r = reg.get(npi)
        if r is None or (r["deactivated"] and not r["reactivated"]) or not r["legal_name"]:
            rows[npi] = dict(zip5=v["zip5"], walk_in=None, kind="unknown", fam="")
            continue
        names = norm(r["legal_name"]) + " | " + norm(r["other_name"])
        codes = set(r["taxonomies"].split(";"))
        walk = r["primary_taxonomy"] in WALK_IN or (r["primary_taxonomy"] not in codes and bool(codes & WALK_IN))
        walk = walk and not NOT_STOREFRONT.search(names)
        rows[npi] = dict(zip5=v["zip5"], walk_in=walk, names=names, fam=family(r["legal_name"]))
    count = collections.Counter(x["fam"] for x in rows.values() if x["walk_in"])
    known = [x["walk_in"] for x in rows.values() if x["walk_in"] is not None]
    share = sum(known) / len(known)          # a retired number keeps no codes: count it as walk-in at the known share
    for x in rows.values():
        x["w"] = share if x["walk_in"] is None else float(bool(x["walk_in"]))
        if x["walk_in"] is None:
            continue
        n = x["names"]
        if DRUG_CHAIN.search(n):
            x["kind"] = "drugstore chain"
        elif IN_STORE.search(n):
            x["kind"] = "counter in a store"
        elif HEALTH.search(n):
            x["kind"] = "health system"
        elif count[x["fam"]] >= 4 and x["fam"] not in GENERIC:
            x["kind"] = "drugstore chain"
        else:
            x["kind"] = "independent"
    return rows


def zip_to_county():
    """ZCTA -> county, by the nearest tract's internal point (as density_cars.zips maps ZCTAs to metros)."""
    from scipy.spatial import cKDTree
    zk = pd.read_csv(os.path.join(DATA, "raw", "density", "gaz", "2023_Gaz_zcta_national.txt"), sep="\t", dtype=str)
    zk.columns = [c.strip() for c in zk.columns]
    tg = pd.read_csv(os.path.join(DATA, "raw", "density", "gaz", "2023_Gaz_tracts_national.txt"), sep="\t", dtype=str)
    tg.columns = [c.strip() for c in tg.columns]
    tree = cKDTree(np.c_[tg["INTPTLAT"].astype(float), tg["INTPTLONG"].astype(float)])
    _, ix = tree.query(np.c_[zk["INTPTLAT"].astype(float), zk["INTPTLONG"].astype(float)])
    return dict(zip(zk["GEOID"], tg["GEOID"].str[:5].values[ix]))


def barcelona():
    """Barcelona's pharmacies in the city's 2024 ground-floor census (activity 2002000, "Farmacies PARAFARMACIA"), active,
    named as a pharmacy and not a parapharmacy (which sells no prescriptions): how many and how far apart. Names are read
    only to sort, never kept."""
    from scipy.spatial import cKDTree
    rows = []
    with open(os.path.join(DATA, "raw", "density", "bcn", "2024_CensComercial_BCN.csv"), encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            if r["Codi_Activitat_2022"] != "2002000" or r["Codi_Principal_Activitat"] != "1":
                continue
            n = norm(r["Nom_Local"].replace("À", "A"))
            kind = "parapharmacy" if "PARAFARM" in n else ("pharmacy" if re.search(r"FARM[AÀ]CI", n) else "other")
            rows.append((kind, float(r["X_UTM_ETRS89"]), float(r["Y_UTM_ETRS89"]), r["SN_Mercat"] == "Si" or
                         r["SN_Galeria"] == "Si" or r["SN_CComercial"] == "Si"))
    kinds = collections.Counter(k for k, *_ in rows)
    xy = np.array([(x, y) for k, x, y, _ in rows if k == "pharmacy"])
    d, _ = cKDTree(xy).query(xy, k=2)
    nn = d[:, 1]
    return dict(active_in_activity_2002000=len(rows), by_name=dict(kinds),
                pharmacies_in_a_market_gallery_or_mall=sum(1 for k, *_, inside in rows if k == "pharmacy" and inside),
                nearest_pharmacy_m=dict(p25=float(np.percentile(nn, 25)), median=float(np.median(nn)),
                                        p75=float(np.percentile(nn, 75)), p90=float(np.percentile(nn, 90))),
                share_within_250_m_of_another=float((nn < 250).mean()))


def main():
    reg, nets = load()
    cls = {tag: classify(reg, n) for tag, n in nets.items()}
    z2c = zip_to_county()

    people = D.acs_people()
    tracts, county, metro = D.geography(people)
    ci = DC.cars_income("0500000US")
    C = county.copy()
    for k in ("vph", "income", "households"):
        C[k] = C.index.map(lambda g: ci.get(g, {}).get(k, np.nan))
    C["state"] = C.index.str[:2]
    C = C[(C["pop"] > 0) & C["vph"].notna() & (C["income"] > 0) & (C["pop"] / C["households"] <= 6)]
    C["band"] = pd.cut(C["pwd"], D.COUNTY_EDGES, labels=False, right=False)

    # counts by county, kind and year
    def by_county(rows, kinds):
        out = collections.defaultdict(lambda: collections.defaultdict(float)); unplaced = 0
        for x in rows.values():
            if not x["w"] or x["kind"] not in kinds:
                continue
            c = z2c.get(x["zip5"])
            if c is None:
                unplaced += x["w"]; continue
            out[x["kind"]][c] += x["w"]
        return out, unplaced

    # the national picture
    national = {}
    for tag, rows in cls.items():
        k = collections.Counter(("walk-in" if x["walk_in"] else ("not a storefront" if x["walk_in"] is False else "no record"))
                                for x in rows.values())
        kk = collections.Counter()
        for x in rows.values():
            kk[x["kind"]] += x["w"]
        national[tag] = dict(on_the_lists=len(rows), status=dict(k), walk_in_by_kind=dict(kk))
    cnt, unplaced = {}, {}
    for tag, rows in cls.items():
        cnt[tag], unplaced[tag] = by_county(rows, set(KINDS))
        national[tag]["walk_in_not_placed_in_a_county"] = unplaced[tag]

    # County Business Patterns' pharmacies (446110), for the same counties
    cbp = collections.defaultdict(float)
    with open(os.path.join(DATA, "raw", "reach", "cbp", "cbp22co.txt"), encoding="latin-1") as f:
        for r in csv.DictReader(f):
            if r["naics"] == "446110":
                cbp[r["fipstate"] + r["fipscty"]] += float(r["est"])

    # 1. per 100,000 residents by county density band
    bands = []
    for i in range(len(D.COUNTY_EDGES) - 1):
        b = C[C["band"] == i]
        if not len(b):
            continue
        pop = float(b["pop"].sum())
        row = dict(band=BAND_NAMES[i], lo=D.COUNTY_EDGES[i], counties=int(len(b)), people=pop,
                   pwd=float((b["pop"] * b["pwd"]).sum() / pop),
                   vph=float((b["vph"] * b["households"]).sum() / b["households"].sum()),
                   cbp_pharmacies_per_100k=float(sum(cbp.get(c, 0.0) for c in b.index) / pop * 1e5))
        for tag in cnt:
            per = {k: float(sum(cnt[tag][k].get(c, 0.0) for c in b.index) / pop * 1e5) for k in KINDS}
            per["every counter"] = sum(per.values())
            per["standalone (drugstore chain + independent)"] = per["drugstore chain"] + per["independent"]
            row[tag] = per
        bands.append(row)

    # 2. the car test on each kind (2022, to sit beside County Business Patterns 2022 and density_cars.py)
    XC = DC.design(C); off = np.log(C["pop"].values)
    states = pd.get_dummies(C["state"], prefix="s", drop_first=True, dtype=float)
    XCS = pd.concat([XC, states], axis=1); gs = C["state"].astype("category").cat.codes.values
    Z, _ = DC.zips(people, tracts, metro)
    XZ = DC.design(Z).drop(columns="const"); gz = Z["cbsa"].astype("category").cat.codes.values
    zc = collections.defaultdict(lambda: collections.defaultdict(float))
    for x in cls["2022-06"].values():
        if x["w"]:
            zc[x["kind"]][x["zip5"]] += x["w"]
    series = {k: k for k in KINDS if k != "unknown"}
    series["every counter"] = KINDS
    series["standalone (drugstore chain + independent)"] = ["drugstore chain", "independent"]
    cars = {}
    for name, ks in series.items():
        ks = [ks] if isinstance(ks, str) else ks
        yc = np.array([sum(cnt["2022-06"][k].get(c, 0.0) for k in ks) for c in C.index])
        yz = np.array([sum(zc[k].get(z, 0.0) for k in ks) for z in Z.index])
        cars[name] = dict(counties=DC.fit(yc, XC, off), counties_state_fe=DC.fit(yc, XCS, off, groups=gs),
                          zips_metro_fe=DC.fit_fe(yz, XZ, np.log(Z["pop"].values), gz),
                          count=float(yc.sum()))
    yc = np.array([cbp.get(c, 0.0) for c in C.index])
    cars["County Business Patterns pharmacies (446110)"] = dict(counties=DC.fit(yc, XC, off),
                                                                counties_state_fe=DC.fit(yc, XCS, off, groups=gs),
                                                                count=float(yc.sum()))

    # 3. closures and openings, June 2022 to November 2026, among walk-in counters on the 2022 list
    a, b = cls["2022-06"], cls["2026-11"]
    cband = C["band"].to_dict()
    closed = collections.defaultdict(lambda: [0, 0]); closed_band = collections.defaultdict(lambda: [0, 0])
    for npi, x in a.items():
        if not x["w"]:
            continue
        gone = npi not in b or x["walk_in"] is None
        closed[x["kind"]][0] += x["w"]; closed[x["kind"]][1] += gone * x["w"]
        bd = cband.get(z2c.get(x["zip5"]))
        if bd is not None and not np.isnan(bd):
            closed_band[(x["kind"], int(bd))][0] += x["w"]; closed_band[(x["kind"], int(bd))][1] += gone * x["w"]
    opened = collections.Counter(x["kind"] for npi, x in b.items() if x["walk_in"] and npi not in a)

    # North Dakota: a pharmacy there must be majority-owned by pharmacists (N.D.C.C. 43-15-35(1)(e)), with permits held
    # on 1 July 1963 and hospital pharmacies excepted. Its neighbours and the US, county by county in the same bands.
    states = {"38": "North Dakota", "46": "South Dakota", "30": "Montana", "27": "Minnesota", "56": "Wyoming",
              "31": "Nebraska", "19": "Iowa", "": "United States"}
    nd = []
    for st, nm in states.items():
        for lo_band in (0, 1, 2):
            b_ = C[(C["band"] == lo_band) & (C["state"] == st if st else True)]
            pop = float(b_["pop"].sum())
            if pop < 50000:
                continue
            per = {k: float(sum(cnt["2022-06"][k].get(c, 0.0) for c in b_.index) / pop * 1e5) for k in KINDS}
            nd.append(dict(state=nm, band=BAND_NAMES[lo_band], counties=int(len(b_)), people=pop,
                           every_counter=sum(per.values()), **per,
                           cbp_pharmacies=float(sum(cbp.get(c, 0.0) for c in b_.index) / pop * 1e5)))
    closures = dict(by_kind={k: dict(on_the_2022_list=v[0], gone_by_2026=v[1], share_gone=v[1] / v[0] if v[0] else None)
                             for k, v in closed.items()},
                    opened_since_2022=dict(opened),
                    by_kind_and_band=[dict(kind=k, band=BAND_NAMES[i], n=v[0], share_gone=v[1] / v[0] if v[0] else None)
                                      for (k, i), v in sorted(closed_band.items())])

    # Hampton Roads (the metro's counties) and Norfolk, per 100,000 residents
    hr_c = set(tracts.loc[tracts["cbsa"] == "47260", "county"])
    places = {}
    for nm, cs in (("Hampton Roads", hr_c), ("Norfolk", {"51710"})):
        pop = float(county.loc[[c for c in cs if c in county.index], "pop"].sum())
        places[nm] = dict(people=pop, cbp_pharmacies=float(sum(cbp.get(c, 0.0) for c in cs) / pop * 1e5))
        for tag in cnt:
            per = {k: float(sum(cnt[tag][k].get(c, 0.0) for c in cs) / pop * 1e5) for k in KINDS}
            per["every counter"] = sum(per.values())
            places[nm][tag] = per
    bcn = barcelona()

    # 4. the walk threshold on every counter, by density_viability's rule
    MV = json.load(open(os.path.join(DATA, "output", "density_measure.json")))["county_curves"]
    V0 = json.load(open(os.path.join(DATA, "output", "density_viability.json")))
    r_cal = V0["calibration"]["r"]
    xs = np.array([bb["pwd"] for bb in MV["bands"]])
    grid = np.geomspace(50, 60000, 600)

    def threshold(per_100k):
        f = DV.curve(xs, np.array(per_100k))
        E = f(grid / r_cal) / 1e5 * grid * DV.DISC_KM2
        hit = np.where(E >= 1)[0]
        return float(grid[hit[0]] * DV.DISC_KM2) if len(hit) else None

    def curve_on_measure_bands(tag, ks):
        """Counters per 100,000 on density_measure's own county bands (the same counties and people the curves use)."""
        cd = county.copy(); cd["band"] = pd.cut(cd["pwd"], D.COUNTY_EDGES, labels=False, right=False)
        out = []
        for i in range(len(D.COUNTY_EDGES) - 1):
            idx = cd.index[cd["band"] == i]; pop = float(cd.loc[idx, "pop"].sum())
            out.append(float(sum(cnt[tag][k].get(c, 0.0) for k in ks for c in idx) / pop * 1e5) if pop else None)
        return out

    pharm = next(k for k in MV["kinds"] if k["kind"] == "Pharmacy")
    thresholds = dict(county_business_patterns=threshold(pharm["per_100k"]))
    curves = dict(county_business_patterns=pharm["per_100k"])
    for tag in cnt:
        for name, ks in (("every counter", KINDS), ("standalone", ["drugstore chain", "independent"]),
                         ("independent", ["independent"])):
            c = curve_on_measure_bands(tag, ks)
            curves[f"{name}, {tag}"] = c
            thresholds[f"{name}, {tag}"] = threshold(c)
    for name in ("every counter, 2022-06", "every counter, 2026-11"):
        V1 = json.loads(json.dumps(V0))
        for k in V1["kinds"]:
            if k["kind"] == "Pharmacy":
                k["threshold_walk_people"] = thresholds[name]
        V1["note"] = f"density_pharmacies.py: the pharmacy threshold on {name} (Medicare network lists)"
        json.dump(V1, open(os.path.join(DATA, "output", f"density_viability_pharmacies_{name.split(', ')[1]}.json"), "w"))

    R = dict(rules=dict(walk_in_codes=sorted(WALK_IN), kinds=KINDS, chain_if_a_name_has=4,
                        car_fit="density_cars.py: Poisson, offset log people, quartic in log PWD, vehicles per household,"
                                " log income, household size; rate ratio for half a vehicle fewer per household"),
             national=national, bands=bands, north_dakota=nd, hampton_roads_and_norfolk=places, barcelona=bcn, cars=cars, closures=closures, thresholds=thresholds, curves=curves,
             curve_bands_pwd=list(xs))
    json.dump(R, open(OUT, "w"), indent=1, default=float)

    for tag, v in national.items():
        print(tag, v)
    print(f"\n{'band':>14}{'vph':>6}{'CBP':>7}" + "".join(f"{k[:16]:>18}" for k in KINDS + ["every counter"]))
    for r in bands:
        for tag in cnt:
            print(f"{r['band']:>14}{r['vph']:6.2f}{r['cbp_pharmacies_per_100k']:7.1f}"
                  + "".join(f"{r[tag][k]:18.1f}" for k in KINDS + ["every counter"]) + f"  {tag}")
    print()
    for k, v in cars.items():
        cell = lambda f: f"{f['rr_half_fewer']:5.2f} [{f['rr_ci'][0]:.2f},{f['rr_ci'][1]:.2f}]"
        print(f"{k:46}" + "".join(f"{cell(v[f]):>20}" if f in v else f"{'-':>20}"
                                  for f in ("counties", "counties_state_fe", "zips_metro_fe")) + f"  n={v['count']:.0f}")
    print("\nclosures", json.dumps(closures["by_kind"], indent=0), "opened", closures["opened_since_2022"])
    for r in closures["by_kind_and_band"]:
        print(f"  {r['kind']:20} {r['band']:>14} n={r['n']:6} gone {r['share_gone']:.1%}")
    print()
    for r in nd:
        print(f"  {r['state']:14} {r['band']:>10} counties {r['counties']:4} people {r['people']:>10,.0f}  every {r['every_counter']:5.1f}"
              f"  store {r['counter in a store']:5.1f}  chain {r['drugstore chain']:5.1f}  indep {r['independent']:5.1f}"
              f"  CBP {r['cbp_pharmacies']:5.1f}")
    print(json.dumps(places, indent=0, default=lambda v: round(v, 1)))
    print("Barcelona", bcn)
    print("\nthresholds", {k: (round(v) if v else None) for k, v in thresholds.items()})


if __name__ == "__main__":
    main()
