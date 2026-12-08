"""Cars: what lets Norfolk's households own fewer of them, and what is a car fewer worth?

Jason (12-07): "Let's go full anti car then. That was my original goal anyway". The climate page counts trips: a corner
shop takes about 99 miles a year off a household's driving in its central case. A car the household no longer owns
takes off its miles, its costs and its parking all at once. So this asks four things:

  A. Norfolk's block groups. Cars per household, the share with none and the share with two or more (ACS 2019-23
     B25044, tenure by vehicles available), against what's within reach of home:
       - on foot (the walk graph from 2020 census blocks, weighted by homes): a small shop within 5 minutes (the
         permission study's assessor classes), one off a fast road, a convenience store or supermarket within 5 or 10
         minutes (OpenStreetMap), shop jobs and all jobs within 10 minutes (LODES 2023, retail and food);
       - by transit: jobs reachable on HRT within 45 and 60 minutes in the morning peak (data/transit/).
     Controls: log median household income (B19013), the share renting (B25003), log homes per acre (2020 census
     blocks), people per home. Weighted least squares, weighted by households, standard errors clustered by tract.
     Block groups with fewer than 100 households, or more than 4 people a home (group quarters), are left out.
  B. The 52 metros (2017 NHTS household file, household weights): vehicles per household, the share with none,
     vehicles per driver. Norfolk's rank, and the line on the share of residents near a shop and density
     (metros.json); then the household-level slope on its own block group's density, a check on A's density slope
     from a different survey, year and set of places.
  C. The car a household could drop: the least-driven vehicle in households with two or more (NHTS vehicle file,
     BESTMILE, the survey's best estimate of a vehicle's annual miles).
  D. What it's worth: miles, CO2 (EPA's 400 g a mile), dollars (CEX 2025, AAA 2026), against the corner shop's 99
     miles and the IPCC's 2030 milestone for the household's driving; and the cars that A's two levers, density and
     transit reach, go with.

Limits: A and B are cross-sections. Households that want fewer cars choose dense, transit-served places; the income
and renting controls take out some of that, not all. Density bundles parking, building type and age. Dropping the
least-driven car doesn't drop all its miles if some trips move to the car that's kept, so its miles are an upper
bound on what's saved. The NHTS is 2017; its dollars are 2017's.

Reads data/raw/ (fetch_norfolk.py, fetch_street_life.py, fetch_metros.py), data/output/metros.json and
data/transit/access_bg.json; writes data/output/norfolk_cars.json. About 1 min.

    python3 data/scripts/analyze_cars.py
"""
import json
import os

import numpy as np
import pandas as pd
import shapely
import statsmodels.api as sm
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
from shapely import STRtree

from analyze_permission import OFF, SMALL
from analyze_spaces import geoms
from analyze_topology import FAST, speed
from walkgraph import RAW, TO_FT, walk_graph

HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, "../output")
TRANSIT = os.path.join(HERE, "../transit/access_bg.json")
NOR, NOR_CITY = "47260", "51710"
FIVE, TEN = 1320.0, 2640.0                 # feet: a 5- and a 10-minute walk
MIN_HH, MAX_PPH = 100, 4
CONTROLS = ["linc", "renters", "ldens", "pph"]
Z90 = 1.645
INC = {"01": 5, "02": 12.5, "03": 20, "04": 30, "05": 42.5, "06": 62.5, "07": 87.5, "08": 112.5, "09": 137.5,
       "10": 175, "11": 225}               # NHTS HHFAMINC, $1,000s, band midpoints

# Borrowed.
G_CO2_MILE = 400        # EPA, "Greenhouse gas emissions from a typical passenger vehicle" (as the climate page)
IPCC_2030 = 0.48        # AR6 SYR SPM Table SPM.1: CO2 -48% from 2019 by 2030 on 1.5 C pathways (as the climate page)
CEX_2025 = dict(        # BLS Consumer Expenditure Surveys 2025, Table 2500, all consumer units, annual means
    vehicles=1.9,                       # "Vehicles [I]", average number in consumer unit
    purchases=5023.40,                  # "Vehicle purchases (net outlay)"
    fuel=2503.49,                       # "Gasoline and other fuels"
    other=4765.19,                      # "Other vehicle expenses": finance, maintenance, rental/licenses, insurance
)
AAA_2026 = dict(        # AAA, Your Driving Costs 2026: a new car, weighted average of seven categories
    per_year_15k=12863,                 # "total cost per year", 15,000 miles a year
    per_year_10k=10992,                 # "total cost per year", 10,000 miles a year, the lowest mileage priced
    ownership_per_year=8506,            # insurance, license/registration/taxes, depreciation, finance
)


def snapper(nodes, main_ids):
    kd = cKDTree(nodes[main_ids])

    def snap(xy):
        s, k = kd.query(xy)
        return s, main_ids[k]
    return snap


def lonlat_ft(lon, lat):
    return np.array([TO_FT(float(x), float(y)) for x, y in zip(lon, lat)])


def wls(Z, y, X, w="households", group=None):
    f = sm.WLS(Z[y], sm.add_constant(Z[X]), weights=Z[w])
    return f.fit(cov_type="cluster", cov_kwds={"groups": group}) if group is not None else f.fit(cov_type="HC1")


def coef(f, k):
    b, se = float(f.params[k]), float(f.bse[k])
    return dict(b=round(b, 4), ci90=[round(b - Z90 * se, 4), round(b + Z90 * se, 4)], p=round(float(f.pvalues[k]), 3))


def block_groups():
    """Part A's frame: one row per Norfolk block group, from blocks and the ACS."""
    G, nodes, main_ids, _, _, info = walk_graph()
    n = info["nodes"]
    snap = snapper(nodes, main_ids)

    P = pd.read_csv(os.path.join(RAW, "norfolk_parcels_joined.csv"), dtype={"gpin": str, "code": str})
    P = P[P.x.notna()].drop_duplicates("gpin").reset_index(drop=True)
    fast = STRtree([g for p, g in geoms("streets") if (speed(p) or 0) >= FAST])
    P["dfast"] = fast.query_nearest(shapely.points(P.x.values, P.y.values), return_distance=True,
                                    all_matches=False)[1]
    P["snap"], P["node"] = snap(P[["x", "y"]].to_numpy())
    small = P.code.isin(SMALL)
    D_small = dijkstra(G, indices=np.unique(P.node[small]), min_only=True)
    D_off = dijkstra(G, indices=np.unique(P.node[small & (P.dfast >= OFF)]), min_only=True)
    o = pd.read_csv(os.path.join(RAW, "osm_places.csv"))
    o = o[o.shop.isin(["convenience", "supermarket"])]
    D_groc = dijkstra(G, indices=np.unique(snap(lonlat_ft(o.lon, o.lat))[1]), min_only=True)

    w = pd.read_csv(os.path.join(RAW, "lodes_wac_2023.csv"), dtype={"w_geocode": str},
                    usecols=["w_geocode", "C000", "CNS07", "CNS18"])
    w = w[w.w_geocode.str.startswith(NOR_CITY)].merge(
        pd.read_csv(os.path.join(RAW, "lodes_blocks.csv"), dtype={"block": str}), left_on="w_geocode", right_on="block")
    wn = snap(lonlat_ft(w.lon, w.lat))[1]
    jobs_at = np.bincount(wn, weights=w.C000, minlength=n)
    shop_at = np.bincount(wn, weights=w.CNS07 + w.CNS18, minlength=n)

    b = pd.read_csv(os.path.join(RAW, "census_blocks_2020.csv"), dtype={"GEOID": str})
    b["snap"], b["node"] = snap(lonlat_ft(b.INTPTLON, b.INTPTLAT))
    for k, D in (("small", D_small), ("off", D_off), ("groc", D_groc)):
        b["w_" + k] = D[b.node] + b.snap
    src = np.unique(b.node[b.HU100 > 0])
    jobs10, shop10 = {}, {}
    for i in range(0, len(src), 400):
        c = src[i:i + 400]
        r = dijkstra(G, indices=c, limit=TEN) <= TEN
        jobs10.update(zip(c, r @ jobs_at))
        shop10.update(zip(c, r @ shop_at))
    b["jobs10"], b["shop10"] = b.node.map(jobs10).fillna(0), b.node.map(shop10).fillna(0)
    b["bg"] = b.GEOID.str[:12]

    def agg(g):
        h = g.HU100

        def share(x):
            return float((h * x).sum() / h.sum())
        return pd.Series(dict(homes=h.sum(), pop=g.POP100.sum(),
                              near_small=share(g.w_small <= FIVE), near_off=share(g.w_off <= FIVE),
                              near_groc=share(g.w_groc <= FIVE), groc10=share(g.w_groc <= TEN),
                              jobs10=share(g.jobs10), shop10=share(g.shop10)))
    B = b[b.HU100 > 0].groupby("bg").apply(agg)
    B["acres"] = b.groupby("bg").AREALAND.sum() / 4046.86

    def acs(t):
        a = pd.read_csv(os.path.join(RAW, f"acs_{t}_bg.csv"))
        return a.set_index(a.GEO_ID.str[-12:])
    V, inc, ten = acs("b25044"), acs("b19013"), acs("b25003")
    # B25044: owner rows E003 (none) .. E008 (5+), renter rows E010 (none) .. E015 (5+); 5+ counted as 5.
    cars = sum(k * (V[f"B25044_E{o:03d}"] + V[f"B25044_E{r:03d}"])
               for k, o, r in [(1, 4, 11), (2, 5, 12), (3, 6, 13), (4, 7, 14), (5, 8, 15)])
    B["households"] = V.B25044_E001
    B["cars"] = cars
    B["cars_per_hh"] = cars / V.B25044_E001
    B["carless"] = (V.B25044_E003 + V.B25044_E010) / V.B25044_E001
    B["two_plus"] = V[[f"B25044_E{i:03d}" for i in (5, 6, 7, 8, 12, 13, 14, 15)]].sum(axis=1) / V.B25044_E001
    B["income"] = inc.B19013_E001.where(inc.B19013_E001 > 0)
    B["linc"] = np.log(B.income)
    B["renters"] = ten.B25003_E003 / ten.B25003_E001
    B["homes_acre"] = B.homes / B.acres
    B["ldens"] = np.log(B.homes_acre)
    B["pph"] = B["pop"] / B.homes
    B["lshop10"], B["ljobs10"] = np.log1p(B.shop10), np.log1p(B.jobs10)

    A = pd.DataFrame(json.load(open(TRANSIT))["bg"]).set_index("id")
    B = B.join(A[["stop_m", "j45", "j60"]])
    B["lj45"], B["lj60"] = np.log1p(B.j45), np.log1p(B.j60)
    return B


MEASURES = {
    "near_small": "a small shop within a 5-minute walk (share of homes)",
    "near_off": "a small shop off a fast road within a 5-minute walk (share of homes)",
    "near_groc": "a convenience store or supermarket within a 5-minute walk (share of homes)",
    "groc10": "a convenience store or supermarket within a 10-minute walk (share of homes)",
    "lshop10": "shop jobs within a 10-minute walk (log)",
    "ljobs10": "all jobs within a 10-minute walk (log)",
    "lj45": "jobs reachable by transit within 45 minutes (log)",
    "lj60": "jobs reachable by transit within 60 minutes (log)",
}
SPECS = [[], ["near_small"], ["near_off"], ["near_groc"], ["groc10"], ["lshop10"], ["ljobs10"], ["lj45"], ["lj60"],
         ["lj45", "ljobs10"], ["lj45", "ljobs10", "near_small"]]
OUTCOMES = {"cars_per_hh": "cars per household", "carless": "share of households with no car",
            "two_plus": "share with two or more"}


def part_a(B):
    Z = B[(B.households >= MIN_HH) & (B.pph <= MAX_PPH)].dropna(subset=["cars_per_hh", "linc", "renters", "ldens",
                                                                         "lj45"])
    grp = pd.factorize(Z.index.str[:11])[0]
    fits = {}
    for y in OUTCOMES:
        fits[y] = []
        for x in SPECS:
            f = wls(Z, y, x + CONTROLS, group=grp)
            fits[y].append(dict(measures=x, r2=round(float(f.rsquared), 3),
                                coef={k: coef(f, k) for k in x + CONTROLS}))
    q = Z[list(MEASURES) + CONTROLS + ["homes_acre", "j45"]].quantile([0.1, 0.25, 0.5, 0.75, 0.9])
    iqr = {k: round(float(q.loc[0.75, k] - q.loc[0.25, k]), 3) for k in list(MEASURES) + CONTROLS}

    def get(y, x, k):
        return next(r for r in fits[y] if r["measures"] == x)["coef"][k]
    both = ["lj45"]
    lever = dict(
        density=dict(
            note="Doubling homes per acre (log +0.69) and the interquartile range, from the fit with transit reach",
            cars_per_hh_per_log=get("cars_per_hh", both, "ldens"),
            carless_per_log=get("carless", both, "ldens"),
            doubling_cars_per_hh=round(get("cars_per_hh", both, "ldens")["b"] * np.log(2), 3),
            iqr_homes_acre=[round(float(q.loc[0.25, "homes_acre"]), 1), round(float(q.loc[0.75, "homes_acre"]), 1)],
            iqr_cars_per_hh=round(get("cars_per_hh", both, "ldens")["b"] * iqr["ldens"], 3),
        ),
        transit=dict(
            note="The interquartile range of jobs reachable within 45 minutes, with density held",
            iqr_jobs45=[int(q.loc[0.25, "j45"]), int(q.loc[0.75, "j45"])],
            cars_per_hh_per_log=get("cars_per_hh", both, "lj45"),
            carless_per_log=get("carless", both, "lj45"),
            iqr_cars_per_hh=round(get("cars_per_hh", both, "lj45")["b"] * iqr["lj45"], 3),
            iqr_carless=round(get("carless", both, "lj45")["b"] * iqr["lj45"], 3),
        ),
    )
    hh = Z.households
    desc = dict(block_groups=int(len(Z)), of=int(len(B)), tracts=int(len(set(grp))), households=int(hh.sum()),
                cars_per_hh=round(float(np.average(Z.cars_per_hh, weights=hh)), 3),
                carless=round(float(np.average(Z.carless, weights=hh)), 3),
                two_plus=round(float(np.average(Z.two_plus, weights=hh)), 3),
                quantiles={k: {str(p): round(float(v), 3) for p, v in Z[k].quantile([.1, .25, .5, .75, .9]).items()}
                           for k in ["homes_acre", "j45", "jobs10", "shop10", "income", "renters", "near_small",
                                     "near_off", "near_groc", "groc10", "cars_per_hh"]},
                corr=Z[["lj45", "ljobs10", "lshop10", "near_small", "ldens", "linc", "renters"]].corr().round(2)
                .to_dict())
    return dict(sample=desc, measures=MEASURES, outcomes=OUTCOMES, fits=fits, iqr=iqr, levers=lever), Z


def part_b_c():
    d = os.path.join(RAW, "nhts17")
    M = pd.DataFrame(json.load(open(os.path.join(OUT, "metros.json")))["metros"]).set_index("cbsa")
    H = pd.read_csv(os.path.join(d, "hhpub.csv"),
                    usecols=["HOUSEID", "HH_CBSA", "HHVEHCNT", "DRVRCNT", "HHSIZE", "WRKCOUNT", "HHFAMINC", "HOMEOWN",
                             "HBRESDN", "WTHHFIN"],
                    dtype={"HOUSEID": str, "HH_CBSA": str, "HHFAMINC": str, "HOMEOWN": str})
    H = H[H.HH_CBSA.isin(M.index)].copy()
    H["carless"] = (H.HHVEHCNT == 0).astype(float)
    H["veh_per_driver"] = H.HHVEHCNT / H.DRVRCNT.where(H.DRVRCNT > 0)

    def w(g, c):
        ok = g[c].notna()
        return float(np.average(g.loc[ok, c], weights=g.loc[ok, "WTHHFIN"]))
    R = H.groupby("HH_CBSA").apply(lambda g: pd.Series(dict(veh_hh=w(g, "HHVEHCNT"), carless=w(g, "carless"),
                                                            veh_per_driver=w(g, "veh_per_driver"),
                                                            drivers_hh=w(g, "DRVRCNT"), n=len(g))))
    R = R.join(M[["name", "near", "ldens"]])
    ranks = {}
    for c in ["veh_hh", "carless", "veh_per_driver", "drivers_hh"]:
        r = R[c].rank(method="min")
        ranks[c] = dict(norfolk=round(float(R.loc[NOR, c]), 3), rank_from_lowest=int(r[NOR]), of=int(len(R)),
                        median=round(float(R[c].median()), 3))
    line = {}
    for c in ["veh_hh", "carless"]:
        f = sm.OLS(R[c], sm.add_constant(R[["near", "ldens"]])).fit(cov_type="HC1")
        g = sm.OLS(R.drop(NOR)[c], sm.add_constant(R.drop(NOR)[["near", "ldens"]])).fit()
        pred = float(g.params["const"] + g.params["near"] * R.loc[NOR, "near"] + g.params["ldens"] * R.loc[NOR, "ldens"])
        line[c] = dict(near=coef(f, "near"), ldens=coef(f, "ldens"), r2=round(float(f.rsquared), 3),
                       norfolk=round(float(R.loc[NOR, c]), 3), norfolk_predicted_without_it=round(pred, 3))

    H["inc"] = H.HHFAMINC.map(INC)
    H["ldens_own"] = np.log(H.HBRESDN.where(H.HBRESDN > 0))
    Zh = H.dropna(subset=["inc", "ldens_own"]).copy()
    Zh["linc"], Zh["own"] = np.log(Zh.inc), (Zh.HOMEOWN == "01").astype(float)
    Zh = Zh.join(M[["near"]], on="HH_CBSA")
    X = ["near", "ldens_own", "linc", "DRVRCNT", "WRKCOUNT", "HHSIZE", "own"]
    f = wls(Zh, "HHVEHCNT", X, w="WTHHFIN", group=pd.factorize(Zh.HH_CBSA)[0])
    household = dict(households=int(len(Zh)), r2=round(float(f.rsquared), 3), coef={k: coef(f, k) for k in X},
                     note="Vehicles per household on its metro's share near a shop, its own block group's homes per "
                          "square mile (log), log income, drivers, workers, size and owning; household weights, "
                          "clustered by metro")
    metros = [dict(cbsa=k, name=r["name"], households=int(r.n), veh_hh=round(float(r.veh_hh), 3),
                   carless=round(float(r.carless), 3), veh_per_driver=round(float(r.veh_per_driver), 3),
                   drivers_hh=round(float(r.drivers_hh), 3),
                   near=round(float(r.near), 3)) for k, r in R.sort_values("veh_hh").iterrows()]

    V = pd.read_csv(os.path.join(d, "vehpub.csv"), dtype={"HOUSEID": str, "HH_CBSA": str},
                    usecols=["HOUSEID", "HH_CBSA", "BESTMILE", "HHVEHCNT", "WTHHFIN", "GSTOTCST"])
    V = V[V.HH_CBSA.isin(M.index) & (V.BESTMILE >= 0)]
    two = V[V.HHVEHCNT >= 2]
    least = two.loc[two.groupby("HOUSEID").BESTMILE.idxmin()]
    car = {}
    for nm, d_, a in (("52 metros", least, V), ("Norfolk's metro", least[least.HH_CBSA == NOR], V[V.HH_CBSA == NOR])):
        car[nm] = dict(vehicles=int(len(d_)), miles=round(float(np.average(d_.BESTMILE, weights=d_.WTHHFIN))),
                       median_miles=round(float(d_.BESTMILE.median())),
                       fuel_2017_dollars=round(float(np.average(d_.GSTOTCST.clip(lower=0), weights=d_.WTHHFIN))),
                       all_vehicles_miles=round(float(np.average(a.BESTMILE, weights=a.WTHHFIN))),
                       share_two_plus=round(float(np.average(H[H.HH_CBSA.isin(a.HH_CBSA.unique())].HHVEHCNT >= 2,
                                                              weights=H[H.HH_CBSA.isin(a.HH_CBSA.unique())].WTHHFIN)),
                                            3))
    return dict(ranks=ranks, line=line, household=household, metros=metros), car


def part_d(A, car):
    C = json.load(open(os.path.join(OUT, "metros.json")))
    shop = C["per_household"]
    miles = car["Norfolk's metro"]["miles"]
    t = miles * G_CO2_MILE / 1e6
    hh_t = shop["tonnes_co2_driving_now"]
    cex = round((CEX_2025["purchases"] + CEX_2025["fuel"] + CEX_2025["other"]) / CEX_2025["vehicles"])
    one = dict(miles=miles, tonnes_co2=round(t, 2), dollars_cex=cex, dollars_aaa_new_10k=AAA_2026["per_year_10k"],
               share_of_household_driving=round(miles / shop["miles_driven_now"], 3),
               share_of_ipcc_2030_cut=round(t / (hh_t * IPCC_2030), 2),
               times_corner_shop_central=round(miles / shop["central"]["miles_avoided"]["value"], 1),
               times_corner_shop_generous=round(miles / shop["generous"]["miles_avoided"]["value"], 1))
    per1000 = {}
    for k, dcars in (("density doubled", A["levers"]["density"]["doubling_cars_per_hh"]),
                     ("transit reach, interquartile range", A["levers"]["transit"]["iqr_cars_per_hh"])):
        n = -dcars * 1000
        per1000[k] = dict(cars_fewer=round(n), miles=round(n * miles), tonnes_co2=round(n * t),
                          dollars_cex=round(n * cex))
    per1000["corner shop within 5 minutes, central"] = dict(
        cars_fewer=0, miles=round(1000 * shop["central"]["miles_avoided"]["value"]),
        tonnes_co2=round(1000 * shop["central"]["tonnes_co2"]))
    return dict(one_car=one, per_1000_households=per1000,
                borrowed=dict(g_co2_mile=G_CO2_MILE, ipcc_2030=IPCC_2030, cex_2025=CEX_2025, aaa_2026=AAA_2026),
                notes=["A car's miles are an upper bound on what dropping it saves: some of its trips move to the car "
                       "that's kept, walked, bused or not made. The survey doesn't say how many.",
                       "CEX dollars are what households actually spend per vehicle, all ages, purchases spread over "
                       "the households that didn't buy that year; AAA's are a new car's full cost.",
                       "Per 1,000 households, the cars fewer come from the cross-section's slopes, not from a change "
                       "observed over time."])


def main():
    B = block_groups()
    A, Z = part_a(B)
    metros, car = part_b_c()
    D = part_d(A, car)
    out = dict(norfolk_block_groups=A, metros=metros, least_driven_car=car, a_car_fewer=D)
    with open(os.path.join(OUT, "norfolk_cars.json"), "w") as f:
        json.dump(out, f, indent=1)
    s = A["sample"]
    print(f"A: {s['block_groups']} block groups, {s['households']:,} households, {s['cars_per_hh']} cars each, "
          f"{s['carless']:.1%} with none")
    for y in OUTCOMES:
        for r in A["fits"][y]:
            print(f"  {y:12s} {str(r['measures']):34s} R2 {r['r2']:.2f}",
                  {k: (v["b"], v["p"]) for k, v in r["coef"].items() if k in r["measures"] + ["ldens"]})
    print("levers", json.dumps(A["levers"], indent=1))
    print("B:", json.dumps(metros["ranks"]), json.dumps(metros["line"]), json.dumps(metros["household"]["coef"]))
    print("C:", json.dumps(car))
    print("D:", json.dumps(D["one_car"]), json.dumps(D["per_1000_households"]))


if __name__ == "__main__":
    main()
