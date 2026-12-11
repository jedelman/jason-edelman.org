"""How density changes what a place can keep open: every US metro, kind by kind.

Jason (12-10): "Look at success rate and margins for all businesses and public service utilization as a function
of density, and then let's construct a viability model that selects as density increases."

This script measures; density_viability.py models. Inputs are Census bulk files (the API now wants a key), kept in
data/raw/density/ (gitignored):
  - ACS 2019-2023 5-year B01003 (people) for tracts, counties and ZCTAs; 2023 Gazetteer land areas.
  - 2023 county-to-CBSA delineation (the one County Business Patterns 2022 uses).
  - County Business Patterns 2022 by metro (cbp22msa) and ZIP Business Patterns 2022 detail (zbp22detail).
  - Business Dynamics Statistics 2023: county x sector (entry and exit) and county x establishment age.

Density is population-weighted density (PWD): the density of the tract the average resident lives in, in people per
km2. It is what a resident experiences, where plain density counts empty land.

Measures written to data/output/density_measure.json:
  1. scaling: for each kind of business, a Poisson fit across metros of establishments on log people and log PWD:
     est = exp(a) * pop^b * PWD^g. b near 1 means one per so many people whatever the city; g > 0 means density
     brings more of that kind per person, g < 0 fewer.
  2. zip_curves: people per establishment by ZCTA density decile, for the kinds the ZIP file counts well (it
     suppresses large establishments: it holds 13% of hospitals but 96% of full-service restaurants).
  3. dynamics: establishment entry and exit rates, and the share of establishments 11 or more years old, by county
     PWD band, for 2016-2019 and 2022-2023 (the pandemic years left out).

    python3 -I data/scripts/density_measure.py
"""
import collections, csv, json, os, sys
import numpy as np
import pandas as pd
import statsmodels.api as sm

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "..", "raw", "density")
OUT = os.path.join(HERE, "..", "output", "density_measure.json")

KINDS = [  # (label, group, NAICS 2017 codes as used by CBP 2022)
    ("Supermarket", "food", ["445110"]), ("Convenience store", "food", ["445120"]),
    ("Bakery", "food", ["445291", "311811"]), ("Liquor store", "food", ["445310"]),
    ("Full-service restaurant", "food", ["722511"]), ("Fast food", "food", ["722513"]),
    ("Cafe or snack bar", "food", ["722515"]), ("Bar", "food", ["722410"]), ("Food truck", "food", ["722330"]),
    ("Pharmacy", "shop", ["446110"]), ("Clothing store", "shop", ["448140"]), ("Bookstore", "shop", ["451211"]),
    ("Florist", "shop", ["453110"]), ("Gift shop", "shop", ["453220"]), ("Jewelry store", "shop", ["448310"]),
    ("Sporting goods", "shop", ["451110"]), ("Pet store", "shop", ["453910"]), ("Electronics store", "shop", ["443142"]),
    ("Dollar store", "big", ["452319"]), ("Warehouse club or supercenter", "big", ["452311"]),
    ("Department store", "big", ["452210"]), ("Home center", "big", ["444110"]), ("Hardware store", "shop", ["444130"]),
    ("Furniture store", "big", ["442110"]),
    ("Beauty salon", "service", ["812112"]), ("Barber", "service", ["812111"]),
    ("Other personal care (incl. massage)", "service", ["812199"]), ("Dry cleaner", "service", ["812320"]),
    ("Laundromat", "service", ["812310"]), ("Gym", "service", ["713940"]), ("Vet", "service", ["541940"]),
    ("Bank branch", "service", ["522110"]),
    ("Physician's office", "health", ["621111"]), ("Dentist", "health", ["621210"]),
    ("Physical, occupational or speech therapist", "health", ["621340"]), ("Hospital", "health", ["622110"]),
    ("Child care", "care", ["624410"]), ("Private school", "care", ["611110"]), ("Congregation", "care", ["813110"]),
    ("Arts school", "culture", ["611610"]), ("Independent artist, writer or performer", "culture", ["711510"]),
    ("Musical group or artist", "culture", ["711130"]), ("Theater company", "culture", ["711110"]),
    ("Museum", "culture", ["712110"]), ("Movie theater", "culture", ["512131"]), ("Bowling alley", "culture", ["713950"]),
    ("Gas station", "car", ["447110", "447190"]), ("Car wash", "car", ["811192"]),
    ("General auto repair", "car", ["811111"]), ("New car dealer", "car", ["441110"]),
    ("Used car dealer", "car", ["441120"]), ("Auto parts store", "car", ["441310"]), ("Tire dealer", "car", ["441320"]),
    ("Parking lot or garage", "car", ["812930"]), ("Self storage", "car", ["531130"]),
    ("All establishments", "all", ["------"]),
]

ZIP_EDGES = [0, 10, 30, 100, 300, 1000, 3000, 10000, 30000, 1e9]   # people per km2 of ZCTA land

EC_KINDS = [  # (label, group, NAICS 2022 codes as used by the 2022 Economic Census)
    ("Supermarket", "food", ["445110"]), ("Convenience store", "food", ["445131"]), ("Bakery", "food", ["445291"]),
    ("Liquor store", "food", ["445320"]), ("Full-service restaurant", "food", ["722511"]),
    ("Fast food", "food", ["722513"]), ("Cafe or snack bar", "food", ["722515"]), ("Bar", "food", ["722410"]),
    ("Pharmacy", "shop", ["456110"]), ("Clothing store", "shop", ["458110"]), ("Bookstore", "shop", ["459210"]),
    ("Florist", "shop", ["459310"]), ("Gift shop", "shop", ["459420"]), ("Jewelry store", "shop", ["458310"]),
    ("Sporting goods", "shop", ["459110"]), ("Pet store", "shop", ["459910"]), ("Electronics store", "shop", ["449210"]),
    ("Hardware store", "shop", ["444140"]), ("Dollar store", "big", ["455219"]),
    ("Warehouse club or supercenter", "big", ["455211"]), ("Department store", "big", ["455110"]),
    ("Home center", "big", ["444110"]), ("Furniture store", "big", ["449110"]),
    ("Beauty salon", "service", ["812112"]), ("Barber", "service", ["812111"]),
    ("Other personal care (incl. massage)", "service", ["812199"]), ("Dry cleaner", "service", ["812320"]),
    ("Laundromat", "service", ["812310"]), ("Car wash", "car", ["811192"]), ("General auto repair", "car", ["811111"]),
    ("Parking lot or garage", "car", ["812930"]), ("Gas station", "car", ["457110", "457120"]),
    ("New car dealer", "car", ["441110"]), ("Used car dealer", "car", ["441120"]),
    ("Auto parts store", "car", ["441330"]), ("Tire dealer", "car", ["441340"]),
]

SECTORS = {"44-45": "Retail", "72": "Food and lodging", "81": "Other services", "62": "Health care",
           "71": "Arts and recreation", "54": "Professional services", "23": "Construction", "31-33": "Manufacturing",
           "52": "Finance and insurance", "53": "Real estate", "61": "Education", "56": "Administrative and waste",
           "42": "Wholesale", "48-49": "Transport and warehousing", "51": "Information"}


def acs_people():
    out = {}
    with open(os.path.join(RAW, "acs", "acsdt5y2023-b01003.dat")) as f:
        next(f)
        for line in f:
            g, e, _ = line.rstrip("\n").split("|")
            if g.startswith(("1400000US", "0500000US", "860Z200US")):
                out[g] = float(e)
    return out


def gaz(name, key="GEOID"):
    d = pd.read_csv(os.path.join(RAW, "gaz", name), sep="\t", dtype=str)
    d.columns = [c.strip() for c in d.columns]
    return {r[key]: float(r["ALAND"]) / 1e6 for _, r in d.iterrows()}


def geography(people):
    tract_km2 = gaz("2023_Gaz_tracts_national.txt")
    t = pd.DataFrame([(g, people.get("1400000US" + g, 0.0), a) for g, a in tract_km2.items()],
                     columns=["tract", "pop", "km2"])
    t = t[(t["pop"] > 0) & (t["km2"] > 0)]
    t["dens"] = t["pop"] / t["km2"]
    t["county"] = t["tract"].str[:5]
    d = pd.read_excel(os.path.join(RAW, "deline", "list1_2023.xlsx"), header=2, dtype=str).dropna(subset=["FIPS County Code"])
    d["county"] = d["FIPS State Code"] + d["FIPS County Code"]
    cbsa = dict(zip(d["county"], d["CBSA Code"]))
    kind = dict(zip(d["CBSA Code"], d["Metropolitan/Micropolitan Statistical Area"]))
    title = dict(zip(d["CBSA Code"], d["CBSA Title"]))
    t["cbsa"] = t["county"].map(cbsa)
    pwd = lambda g: pd.Series({"pop": g["pop"].sum(), "km2": g["km2"].sum(),
                               "pwd": float((g["pop"] * g["dens"]).sum() / g["pop"].sum())})
    county = t.groupby("county").apply(pwd, include_groups=False)
    metro = t.dropna(subset=["cbsa"]).groupby("cbsa").apply(pwd, include_groups=False)
    metro["metro"] = metro.index.map(lambda c: kind.get(c, "").startswith("Metropolitan"))
    metro["title"] = metro.index.map(title)
    return t, county, metro


def cbp_metro():
    want = {c: k for k, _, cs in KINDS for c in cs}
    est = collections.defaultdict(lambda: collections.defaultdict(float))
    with open(os.path.join(RAW, "cbpmsa", "cbp22msa.txt"), encoding="latin-1") as f:
        for r in csv.DictReader(f):
            k = want.get(r["naics"])
            if k:
                est[k][r["msa"]] += float(r["est"])
    return est


def poisson(y, pop, pwd):
    X = sm.add_constant(np.c_[np.log(pop), np.log(pwd)])
    m = sm.GLM(y, X, family=sm.families.Poisson()).fit(cov_type="HC1")
    ci = m.conf_int()
    return dict(b=float(m.params[1]), b_lo=float(ci[1][0]), b_hi=float(ci[1][1]),
                g=float(m.params[2]), g_lo=float(ci[2][0]), g_hi=float(ci[2][1]), a=float(m.params[0]),
                pearson_disp=float(m.pearson_chi2 / m.df_resid))


def scaling(metro, est):
    M = metro[metro["metro"]].copy()
    rows = []
    for label, group, codes in KINDS:
        y = np.array([est[label].get(c, 0.0) for c in M.index])
        fit = poisson(y, M["pop"].values, M["pwd"].values)
        q = M["pwd"].quantile([0.25, 0.75]).values
        rows.append(dict(kind=label, group=group, naics=codes, total=float(y.sum()),
                         people_per_est=float(M["pop"].sum() / y.sum()) if y.sum() else None,
                         metros_with_none=int((y == 0).sum()), **fit,
                         # per-person change from a quarter-dense metro to a three-quarter-dense one, same size
                         iqr_ratio=float((q[1] / q[0]) ** fit["g"])))
    return rows, dict(metros=int(len(M)), pwd_q25=float(M["pwd"].quantile(.25)), pwd_q75=float(M["pwd"].quantile(.75)),
                      pwd_median=float(M["pwd"].median()))


COUNTY_EDGES = [0, 250, 500, 1000, 2000, 4000, 8000, 16000, 1e9]   # county PWD, people per km2


def county_curves(county):
    """Establishments per 100,000 residents by county PWD band, from County Business Patterns 2022 by county, which
    counts every establishment (the ZIP file drops small cells, more of them where places are thin)."""
    want = {c: k for k, _, cs in KINDS for c in cs}
    est = collections.defaultdict(lambda: collections.defaultdict(float))
    with open(os.path.join(HERE, "..", "raw", "reach", "cbp", "cbp22co.txt"), encoding="latin-1") as f:
        for r in csv.DictReader(f):
            k = want.get(r["naics"])
            if k:
                est[k][r["fipstate"] + r["fipscty"]] += float(r["est"])
    cd = county.copy()
    cd["band"] = pd.cut(cd["pwd"], COUNTY_EDGES, labels=False, right=False)
    bands = []
    for i in range(len(COUNTY_EDGES) - 1):
        b = cd[cd["band"] == i]
        bands.append(dict(band=i, lo=COUNTY_EDGES[i], counties=int(len(b)), people=float(b["pop"].sum()),
                          pwd=float((b["pop"] * b["pwd"]).sum() / b["pop"].sum()) if len(b) else None,
                          examples=list(b.sort_values("pop", ascending=False).index[:3])))
    kinds = []
    for label, group, _ in KINDS:
        per = [float(sum(est[label].get(c, 0.0) for c in cd.index[cd["band"] == i]) / bands[i]["people"] * 1e5)
               if bands[i]["people"] else None for i in range(len(COUNTY_EDGES) - 1)]
        kinds.append(dict(kind=label, group=group, per_100k=per))
    return dict(edges=COUNTY_EDGES[:-1], bands=bands, kinds=kinds)


def zip_curves(people):
    zk = gaz("2023_Gaz_zcta_national.txt")
    z = pd.DataFrame([(g, people.get("860Z200US" + g, 0.0), a) for g, a in zk.items()], columns=["zip", "pop", "km2"])
    z = z[(z["pop"] >= 500) & (z["km2"] > 0)]
    z["dens"] = z["pop"] / z["km2"]
    z["decile"] = pd.cut(z["dens"], ZIP_EDGES, labels=False, right=False)
    want = {c: k for k, _, cs in KINDS for c in cs}
    est = collections.defaultdict(lambda: collections.defaultdict(float))
    with open(os.path.join(RAW, "zbp", "zbp22detail.txt"), encoding="latin-1") as f:
        for r in csv.DictReader(f):
            k = want.get(r["naics"])
            if k:
                est[k][r["zip"]] += float(r["est"])
    nat = {}
    with open(os.path.join(RAW, "cbpus", "cbp22us.txt"), encoding="latin-1") as f:
        for r in csv.DictReader(f):
            k = want.get(r["naics"])
            if k and r["lfo"] == "-":
                nat[k] = nat.get(k, 0) + float(r["est"])
    dec = z.groupby("decile").agg(pop=("pop", "sum"), lo=("dens", "min"), hi=("dens", "max"), med=("dens", "median"),
                                  zips=("zip", "count"))
    nb = len(ZIP_EDGES) - 1
    out = dict(edges=ZIP_EDGES[:-1], deciles=[dict(bin=int(i), people=float(r["pop"]), zips=int(r["zips"]),
                             dens_median=float(r["med"])) for i, r in dec.iterrows()], kinds=[])
    zd = dict(zip(z["zip"], z["decile"]))
    for label, group, codes in KINDS:
        cov = sum(est[label].values()) / nat[label] if nat.get(label) else None
        per = np.zeros(nb)
        for zz, n in est[label].items():
            if zz in zd:
                per[zd[zz]] += n
        out["kinds"].append(dict(kind=label, group=group, zbp_coverage=cov,
                                 per_100k=[float(per[i] / dec.loc[i, "pop"] * 1e5) for i in range(nb)]))
    return out


def dynamics(county):
    years = {2016, 2017, 2018, 2019, 2022, 2023}
    cd = county.copy()
    edges = [0, 250, 500, 1000, 2000, 4000, 8000, 1e9]
    cd["band"] = pd.cut(cd["pwd"], edges, labels=False)
    band = dict(zip(cd.index, cd["band"]))
    agg = collections.defaultdict(lambda: np.zeros(4))   # (sector, band) -> estabs, entries, exits, denom-years
    with open(os.path.join(RAW, "bds", "bds2023_st_cty_sec.csv")) as f:
        for r in csv.DictReader(f):
            if int(r["year"]) not in years or r["sector"] not in SECTORS:
                continue
            b = band.get(r["st"] + r["cty"])
            try:
                es, en, ex = float(r["estabs"]), float(r["estabs_entry"]), float(r["estabs_exit"])
            except ValueError:
                continue
            if b is None or np.isnan(b):
                continue
            agg[(r["sector"], int(b))] += np.array([es, en, ex, 1])
    age = collections.defaultdict(lambda: np.zeros(2))   # band -> estabs aged 11+, all
    with open(os.path.join(RAW, "bds", "bds2023_st_cty_eac.csv")) as f:
        for r in csv.DictReader(f):
            if int(r["year"]) not in years:
                continue
            b = band.get(r["st"] + r["cty"])
            try:
                es = float(r["estabs"])
            except ValueError:
                continue
            if b is None or np.isnan(b):
                continue
            old = r["eagecoarse"].startswith("d)")   # 11 or more years old
            if r["eagecoarse"].startswith("e)"):        # left-censored: age unknown
                continue
            age[int(b)] += np.array([es if old else 0.0, es])
    out = dict(bands=[dict(band=i, pwd_lo=edges[i], pwd_hi=edges[i + 1],
                           counties=int((cd["band"] == i).sum()), people=float(cd.loc[cd["band"] == i, "pop"].sum()))
                      for i in range(len(edges) - 1)], sectors=[], age=[])
    for s, name in SECTORS.items():
        row = dict(sector=name, entry=[], exit=[])
        for i in range(len(edges) - 1):
            v = agg.get((s, i))
            row["entry"].append(float(v[1] / v[0] * 100) if v is not None and v[0] else None)
            row["exit"].append(float(v[2] / v[0] * 100) if v is not None and v[0] else None)
        out["sectors"].append(row)
    out["age"] = [float(age[i][0] / age[i][1] * 100) if age[i][1] else None for i in range(len(edges) - 1)]
    return out


def revenue(metro):
    """Economic Census 2022, metro areas: receipts and payroll per establishment against size and density."""
    want = {c: k for k, _, cs in EC_KINDS for c in cs}
    agg = collections.defaultdict(lambda: np.zeros(4))   # (kind, msa) -> estab, receipts, payroll, emp ($1,000)
    nat = collections.defaultdict(lambda: np.zeros(4))
    for sec in ("44", "72", "81"):
        with open(os.path.join(RAW, "ec", f"s{sec}", f"EC22{sec}BASIC.dat"), encoding="latin-1") as f:
            h = next(f).rstrip("\n").split("|"); ix = {c: i for i, c in enumerate(h)}
            for line in f:
                p = line.rstrip("\n").split("|")
                k = want.get(p[ix["NAICS2022"]])
                if not k or p[ix["#GEOTYPE"]] not in ("01", "08"):
                    continue
                try:
                    v = np.array([float(p[ix[c]]) for c in ("ESTAB", "RCPTOT", "PAYANN", "EMP")])
                except ValueError:
                    continue
                if p[ix["#GEOTYPE"]] == "01":
                    nat[k] += v
                else:
                    agg[(k, p[ix["MSA"]])] += v
    M = metro[metro["metro"]]
    rows = []
    for label, group, _ in EC_KINDS:
        d = [(c, *agg[(label, c)]) for c in M.index if agg.get((label, c)) is not None and agg[(label, c)][0] > 0
             and agg[(label, c)][1] > 0]
        if len(d) < 30:
            continue
        c_, est, rc, pay, emp = map(np.array, zip(*d))
        pop = M.loc[list(c_), "pop"].values; pwd = M.loc[list(c_), "pwd"].values
        X = sm.add_constant(np.c_[np.log(pop), np.log(pwd)])
        fit = lambda y: sm.WLS(y, X, weights=est).fit(cov_type="HC1")
        r_est = fit(np.log(rc / est)); r_pop = fit(np.log(rc * 1000 / pop)); r_pay = fit(pay / rc)
        n = nat[label]
        rows.append(dict(kind=label, group=group, metros=len(d),
                         receipts_per_est_us=float(n[1] * 1000 / n[0]), payroll_share_us=float(n[2] / n[1]),
                         receipts_per_emp_us=float(n[1] * 1000 / n[3]) if n[3] else None,
                         g_receipts_per_est=float(r_est.params[2]), g_receipts_per_est_ci=[float(x) for x in r_est.conf_int()[2]],
                         g_spend_per_resident=float(r_pop.params[2]), g_spend_ci=[float(x) for x in r_pop.conf_int()[2]],
                         payroll_share_per_log_pwd=float(r_pay.params[2])))
    return rows


def soi_zip(people):
    """IRS 2022 individual returns by ZIP: Schedule C (sole proprietor) net profit per return, by ZCTA density."""
    zk = gaz("2023_Gaz_zcta_national.txt")
    dens = {g: people.get("860Z200US" + g, 0.0) / a for g, a in zk.items() if a > 0 and people.get("860Z200US" + g, 0) >= 500}
    agg = np.zeros((len(ZIP_EDGES) - 1, 4))   # returns, schedule C returns, schedule C net ($1,000), AGI ($1,000)
    with open(os.path.join(RAW, "soi", "22zpallnoagi.csv")) as f:
        for r in csv.DictReader(f):
            z = r["ZIPCODE"].zfill(5)
            if z not in dens or z in ("00000", "99999"):
                continue
            b = np.searchsorted(ZIP_EDGES, dens[z], side="right") - 1
            agg[b] += [float(r["N1"]), float(r["N00900"]), float(r["A00900"]), float(r["A00100"])]
    return [dict(bin=i, returns=float(a[0]), schedule_c_share=float(a[1] / a[0]) if a[0] else None,
                 net_per_schedule_c=float(a[2] * 1000 / a[1]) if a[1] else None,
                 agi_per_return=float(a[3] * 1000 / a[0]) if a[0] else None) for i, a in enumerate(agg)]


FUNCS = {"Highways and streets": ["44", "45"], "Police": ["62"], "Fire": ["24"], "Sewerage": ["80"],
         "Solid waste": ["81"], "Parks and recreation": ["61"], "Libraries": ["52"], "Parking": ["60"],
         "Water supply": ["91"]}


def public_spending():
    """Census of Governments 2022: city spending per resident by function (operations plus capital), against density.
    Cities of 10,000+ that spend on the function; density is city population over its land (2023 Gazetteer)."""
    G = os.path.join(RAW, "govfin", "2022_Individual_Unit_files")
    land = gaz("2023_Gaz_place_national.txt")
    city = {}
    with open(os.path.join(G, "Fin_PID_2022.txt"), encoding="latin-1") as f:
        for line in f:
            gid = line[:12]
            if gid[2] != "2":
                continue
            place = gid[:2] + line[111:116]
            try:
                pop = float(line[116:125])
            except ValueError:
                continue
            if pop >= 10000 and land.get(place, 0) > 0:
                city[gid] = dict(state=gid[:2], pop=pop, dens=pop / land[place], name=line[12:76].strip())
    item = {c: fn for fn, cs in FUNCS.items() for c in cs}
    spend = collections.defaultdict(lambda: collections.defaultdict(float))
    with open(os.path.join(G, "2022FinEstDAT_07152026modp.txt"), encoding="latin-1") as f:
        for line in f:
            gid, code = line[:12], line[12:15]
            if gid in city and code[0] in "EFG" and code[1:] in item:
                spend[gid][item[code[1:]]] += float(line[15:27]) * 1000
    df = pd.DataFrame([dict(gid=g, **c, **spend[g]) for g, c in city.items()]).fillna(0.0)
    edges = [0, 500, 1000, 2000, 4000, 8000, 1e9]
    df["band"] = pd.cut(df["dens"], edges, labels=False, right=False)
    out = dict(cities=int(len(df)), edges=edges[:-1], bands=[int((df["band"] == i).sum()) for i in range(len(edges) - 1)],
               functions=[])
    for fn in FUNCS:
        d = df[df[fn] > 0].copy()
        d["pc"] = d[fn] / d["pop"]
        X = pd.get_dummies(d["state"], prefix="s", drop_first=True, dtype=float)
        X["lnd"] = np.log(d["dens"]); X["lnp"] = np.log(d["pop"])
        m = sm.OLS(np.log(d["pc"]), sm.add_constant(X)).fit(cov_type="HC1")
        out["functions"].append(dict(function=fn, cities=int(len(d)),
                                     elasticity=float(m.params["lnd"]), ci=[float(x) for x in m.conf_int().loc["lnd"]],
                                     median_per_resident=[float(d.loc[d["band"] == i, "pc"].median()) if (d["band"] == i).sum() >= 10
                                                          else None for i in range(len(edges) - 1)]))
    return out


def transit():
    """National Transit Database 2024: trips per resident, cost per trip and riders per vehicle hour, by urban area
    density (primary UZA population over its land, 2023 Gazetteer)."""
    rows = json.load(open(os.path.join(HERE, "..", "raw", "ntd", "metrics2024.json")))
    land = gaz("2023_Gaz_ua_national.txt")
    agg = collections.defaultdict(lambda: np.zeros(4))   # trips, cost, revenue hours, pop
    for r in rows:
        u = r.get("uace_code")
        try:
            v = [float(r.get(k) or 0) for k in ("unlinked_passenger_trips", "total_operating_expenses", "vehicle_revenue_hours")]
            pop = float(r.get("primary_uza_population") or 0)
        except ValueError:
            continue
        if u and pop >= 50000:
            agg[u][:3] += v; agg[u][3] = pop
    d = pd.DataFrame([dict(uza=u, trips=a[0], cost=a[1], hours=a[2], pop=a[3], km2=land.get(u, 0)) for u, a in agg.items()])
    d = d[(d["km2"] > 0) & (d["trips"] > 0) & (d["hours"] > 0)]
    d["dens"] = d["pop"] / d["km2"]
    X = sm.add_constant(np.c_[np.log(d["dens"]), np.log(d["pop"])])
    out = dict(urban_areas=int(len(d)))
    for name, y in (("trips_per_resident", d["trips"] / d["pop"]), ("cost_per_trip", d["cost"] / d["trips"]),
                    ("riders_per_vehicle_hour", d["trips"] / d["hours"]), ("hours_per_resident", d["hours"] / d["pop"])):
        m = sm.OLS(np.log(y.values), X).fit(cov_type="HC1")
        out[name] = dict(elasticity=float(m.params[1]), ci=[float(x) for x in m.conf_int()[1]])
    edges = [0, 800, 1000, 1200, 1500, 2000, 1e9]
    d["band"] = pd.cut(d["dens"], edges, labels=False, right=False)
    out["edges"] = edges[:-1]
    out["bands"] = [dict(urban_areas=int((d["band"] == i).sum()),
                         trips_per_resident=float(d.loc[d["band"] == i, "trips"].sum() / d.loc[d["band"] == i, "pop"].sum()),
                         riders_per_hour=float(d.loc[d["band"] == i, "trips"].sum() / d.loc[d["band"] == i, "hours"].sum()),
                         cost_per_trip=float(d.loc[d["band"] == i, "cost"].sum() / d.loc[d["band"] == i, "trips"].sum()))
                    for i in range(len(edges) - 1)]
    return out


def main():
    people = acs_people()
    tracts, county, metro = geography(people)
    est = cbp_metro()
    rows, meta = scaling(metro, est)
    hr = metro.loc["47260"]
    R = dict(meta=dict(**meta, hampton_roads=dict(pop=float(hr["pop"]), pwd=float(hr["pwd"]), km2=float(hr["km2"]))),
             scaling=rows, county_curves=county_curves(county), zip_curves=zip_curves(people), dynamics=dynamics(county),
             revenue=revenue(metro),
             soi=soi_zip(people), public=public_spending(), transit=transit(),
             metros=[dict(cbsa=c, title=r["title"], pop=float(r["pop"]), pwd=float(r["pwd"]))
                     for c, r in metro[metro["metro"]].sort_values("pop", ascending=False).head(60).iterrows()])
    json.dump(R, open(OUT, "w"), indent=1)

    print(f"{meta['metros']} metros; PWD quartiles {meta['pwd_q25']:.0f} / {meta['pwd_median']:.0f} / {meta['pwd_q75']:.0f} per km2;"
          f" Hampton Roads {hr['pwd']:.0f}")
    print("\nrevenue: kind, US receipts/est, payroll share, density elasticity of receipts/est [CI], of spending/resident [CI]")
    for r in sorted(R["revenue"], key=lambda r: -r["g_receipts_per_est"]):
        print(f"  {r['kind']:38}{r['receipts_per_est_us']/1e6:7.2f}M {r['payroll_share_us']:5.0%}"
              f"  {r['g_receipts_per_est']:6.2f} [{r['g_receipts_per_est_ci'][0]:.2f},{r['g_receipts_per_est_ci'][1]:.2f}]"
              f"  {r['g_spend_per_resident']:6.2f} [{r['g_spend_ci'][0]:.2f},{r['g_spend_ci'][1]:.2f}]")
    P = R["public"]; print("\npublic spending per resident, cities 10k+:", P["cities"], "bands from", P["edges"], P["bands"])
    for f in P["functions"]:
        print(f"  {f['function']:22} n={f['cities']:5}  elasticity {f['elasticity']:6.2f} [{f['ci'][0]:.2f},{f['ci'][1]:.2f}]  medians",
              " ".join(f"{x:6.0f}" if x else "   -  " for x in f["median_per_resident"]))
    T = R["transit"]; print("\ntransit:", T["urban_areas"], "urban areas",
          {k: round(v["elasticity"], 2) for k, v in T.items() if isinstance(v, dict) and "elasticity" in v})
    for e, b in zip(T["edges"], T["bands"]): print("  from", e, b)
    print("\nSOI by ZCTA density bin:", ZIP_EDGES)
    for b in R["soi"]:
        print(f"  bin {b['bin']} returns {b['returns']:12,.0f}  sch C share {b['schedule_c_share'] or 0:5.1%}  net/sch C ${b['net_per_schedule_c'] or 0:8,.0f}  AGI/return ${b['agi_per_return'] or 0:8,.0f}")
    print(f"\n{'kind':42}{'ppl/est':>9} {'b (size)':>15} {'g (density)':>17} {'q75/q25':>8}")
    for r in sorted(rows, key=lambda r: -r["g"]):
        print(f"{r['kind']:42}{r['people_per_est'] or 0:9,.0f} {r['b']:6.2f} [{r['b_lo']:.2f},{r['b_hi']:.2f}]"
              f" {r['g']:6.2f} [{r['g_lo']:.2f},{r['g_hi']:.2f}] {r['iqr_ratio']:7.2f}")


if __name__ == "__main__":
    main()
