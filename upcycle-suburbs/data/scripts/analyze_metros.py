"""Driving and walking: what corner shops would change in how Norfolk's households travel, read against America's
large metros.

Norfolk has no travel diary of its own big enough to say how its households would travel with a shop around the corner,
so this compares cities. Each part says what it rests on:

  1. Measured: how households in the 52 metros of a million people or more travel (2017 National Household Travel
     Survey; metros as the survey drew them, 2013 CBSAs). Per metro: the households sampled; annual miles driven per
     household (the survey's best estimate per vehicle, BESTMILE, summed over the household's vehicles); shop visits
     per household per year (trips whose destination purpose is buying goods, annualised by the trip weights), and how
     many were walked and how many driven; the share walked. Norfolk's metro (Virginia Beach-Norfolk-Newport News,
     47260) with 90% intervals from resampling its households.
  2. Measured: the share of shop visits walked, by how far the shop is (the trip's routed length), pooled over the 52
     metros, for visits to buy goods and for visits to buy meals.
  3. Measured: how many of each metro's residents live near a shop. LODES 2017 (the survey's year): the share of
     resident workers (RAC, all jobs) whose home block lies within R_FT, straight line, of a block with K or more jobs
     in retail (NAICS 44-45) or accommodation and food (72), from the blocks' internal points. K and R_FT are set so
     that the measure gives Norfolk city the share the walk graph gives it (analyze_permission.py: the share of homes
     within a 5-minute walk, 1,320 ft, of any shop), so a metro's figure reads as "within a 5-minute walk of a shop".
  4. Modelled (a comparison across cities): least squares across the 52 metros of each travel measure on the shop
     share, alone and with the mean log housing density of the sampled households' block groups (the survey's own
     density measure), the control that matters most; 90% intervals from resampling metros.
  5. Modelled, with borrowed factors: Norfolk's corner shops. The homes the permission study's greedy siting brings
     newly within a 5-minute walk of a shop (25 and 75 shops), times households per home, times the cross-city slope
     for walked visits (per point of share, times 100: a household going from no shop within the walk to one). Three
     cases. Central: the slope discounted for self-selection (people who like to walk choose to live near shops; a
     propensity-score study found ignoring it overstates errand walking by 64%), 72% of walked visits replacing a drive
     (Austin store-walkers asked what they'd have done if they couldn't walk), each a round trip of the mean driven shop
     visit under 2 miles. Generous: the slope as it stands, every walked visit replacing a drive (part 4 finds shop
     visits per household flat across metros), of the mean driven shop visit under 5 miles. As Norfolk's metro walks
     now: the slope scaled by the metro's walked visits against the line's prediction for it, then as central.
     Minutes walked: two legs per visit at the median walked shop leg. Carbon dioxide at a borrowed rate per mile, set
     against the driving of the same households and the IPCC's 2030 milestones. The borrowed constants and their
     sources are below.

Limits: part 4 compares metros, not households, and metros where more people live near shops differ in much else
(transit, density, age of the housing, congestion, parking): the density control takes out some of that, not all, and
shop share and density move together (r about 0.9), so the controlled slope is loose. It's an association across
cities, not the effect of one shop. The survey identifies only large metros, and samples Norfolk's thinly (190
households). Its trips are one travel day per household, annualised. LODES sees jobs, not storefronts. A corner shop is
smaller than the average "shop block" the access measure counts, so if anything the per-household slope is generous for
a corner shop. Miles avoided are only those of shopping; the scenario holds everything else about the households fixed.
CO2 per mile will fall as the fleet electrifies; the walking doesn't.

    python3 data/scripts/analyze_metros.py
"""
import glob
import json
import os
import time

import numpy as np
import pandas as pd
from scipy.spatial import cKDTree

HERE = os.path.dirname(__file__)
RAW = os.path.join(HERE, "../raw")
OUT = os.path.join(HERE, "../output")
NORFOLK_MSA, NORFOLK_CITY = "47260", "51710"
K, R_FT = 5, 1100            # a shop block: 5+ retail or food jobs; near: within 1,100 ft straight line (calibrated)
K_ALT, R_ALT = 1, 1320       # the uncalibrated alternative: any such job within a quarter mile
FT_PER_DEG = 364567          # feet per degree of latitude
DRAWS, SEED = 1000, 2026
CAR = {"03", "04", "05", "06", "18"}                # car, SUV, van, pickup, rental car
WALK = "01"
GOODS, MEALS = "11", "13"                           # WHYTO: buy goods; buy meals
BANDS = [0, 0.25, 0.5, 1, 2, 5, 1e9]
BAND_LABELS = ["under 1/4 mi", "1/4-1/2", "1/2-1", "1-2", "2-5", "5+"]
INC = {"01": 5, "02": 12.5, "03": 20, "04": 30, "05": 42.5, "06": 62.5, "07": 87.5, "08": 112.5, "09": 137.5,
       "10": 175, "11": 250}                         # HHFAMINC band midpoints, $000

# Borrowed. Each was read on its page; the line quoted is the one that carries the number.
G_CO2_PER_MILE = 400         # EPA, "Greenhouse Gas Emissions from a Typical Passenger Vehicle" (updated 3 June 2026),
                             # https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle :
                             # "The average passenger vehicle emits about 400 grams of CO2 per mile."
IPCC_CO2_CUT = {             # IPCC AR6 Synthesis Report, Summary for Policymakers, Table SPM.1, CO2 reductions from 2019
    "1.5C": {"2030": 0.48, "2035": 0.65, "2050": 0.99},   # "Limit warming to 1.5°C (>50%) with no or limited overshoot"
    "2C": {"2030": 0.22, "2035": 0.37, "2050": 0.73},     # "Limit warming to 2°C (>67%)"; medians
}                            # https://www.ipcc.ch/report/ar6/syr/downloads/report/IPCC_AR6_SYR_SPM.pdf
SUBSTITUTION = 0.72          # Handy, Clifton & Fisher (1998), Austin, Table 5-8, "Alternatives to Last Walk to Store": if
                             # unable to walk, the share who would have "Driven to same place" or "Driven to different
                             # place", by neighbourhood 72, 73, 75, 68, 77, 69% (mean 72%); the rest would have stayed home,
                             # taken transit or weren't sure. https://itspubs.ucdavis.edu/download_pdf.php?id=510
SELF_SELECTION = 1 / 1.64    # Cao (2008), Northern California, propensity scores, as reported in Cao, Mokhtarian & Handy
                             # (2008), p. 18: neighbourhood type's influence is "overstated by 29% for driving distance, by
                             # 64% for utilitarian walking [...] if residential self-selection is not controlled for".
                             # https://itspubs.ucdavis.edu/download_pdf.php?id=1194


def load_survey():
    d = os.path.join(RAW, "nhts17")
    T = pd.read_csv(os.path.join(d, "trippub.csv"),
                    usecols=["HOUSEID", "TRPTRANS", "TRPMILES", "VMT_MILE", "WHYTO", "WTTRDFIN", "HH_CBSA",
                             "TRVLCMIN", "TRIPPURP"],
                    dtype={"HOUSEID": str, "TRPTRANS": str, "WHYTO": str, "HH_CBSA": str})
    H = pd.read_csv(os.path.join(d, "hhpub.csv"),
                    usecols=["HOUSEID", "HH_CBSA", "WTHHFIN", "HHFAMINC", "HBRESDN", "RAIL"],
                    dtype={"HOUSEID": str, "HH_CBSA": str, "HHFAMINC": str, "HBRESDN": str, "RAIL": str})
    V = pd.read_csv(os.path.join(d, "vehpub.csv"), usecols=["HOUSEID", "BESTMILE"], dtype={"HOUSEID": str})
    H = H[H.HH_CBSA != "XXXXX"].set_index("HOUSEID")
    T = T[T.HH_CBSA != "XXXXX"].copy()
    H["miles"] = V[V.BESTMILE >= 0].groupby("HOUSEID").BESTMILE.sum().reindex(H.index).fillna(0)
    H["dens"] = pd.to_numeric(H.HBRESDN, errors="coerce").where(lambda s: s > 0)
    H["inc"] = H.HHFAMINC.map(INC)
    T["per_hh"] = T.WTTRDFIN / T.HOUSEID.map(H.WTHHFIN)          # annual trips per household this trip stands for
    T["walk"] = T.TRPTRANS == WALK
    T["car"] = T.TRPTRANS.isin(CAR)
    shop = T[T.WHYTO == GOODS]
    for name, sub in (("visits", shop), ("walked", shop[shop.walk]), ("driven", shop[shop.car])):
        H[name] = sub.groupby("HOUSEID").per_hh.sum().reindex(H.index).fillna(0)
    return T, H


def metro_names():
    x = pd.read_excel(os.path.join(RAW, "nhts17", "cbsa_2013_list1.xls"), header=2, dtype=str)
    x = x[x["FIPS State Code"].notna() & x["FIPS County Code"].notna()]
    x["cty"] = x["FIPS State Code"].str.zfill(2) + x["FIPS County Code"].str.zfill(3)
    return x


def shop_blocks(county_to_metro):
    frames = []
    for path in sorted(glob.glob(os.path.join(RAW, "lodes17", "*_xwalk.csv.gz"))):
        st = os.path.basename(path)[:2]
        xw = pd.read_csv(path, usecols=["tabblk2020", "blklatdd", "blklondd"], dtype={"tabblk2020": str})
        xw["cbsa"] = xw.tabblk2020.str[:5].map(county_to_metro)
        xw = xw[xw.cbsa.notna()]
        if not len(xw):
            continue
        w = pd.read_csv(os.path.join(RAW, "lodes17", f"{st}_wac_2017.csv.gz"), usecols=["w_geocode", "CNS07", "CNS18"],
                        dtype={"w_geocode": str}).rename(columns={"w_geocode": "tabblk2020"})
        r = pd.read_csv(os.path.join(RAW, "lodes17", f"{st}_rac_2017.csv.gz"), usecols=["h_geocode", "C000"],
                        dtype={"h_geocode": str}).rename(columns={"h_geocode": "tabblk2020", "C000": "res"})
        xw = xw.merge(w, how="left").merge(r, how="left").fillna({"CNS07": 0, "CNS18": 0, "res": 0})
        xw["shop"] = xw.CNS07 + xw.CNS18
        frames.append(xw[["tabblk2020", "cbsa", "blklatdd", "blklondd", "shop", "res"]])
    return pd.concat(frames, ignore_index=True)


def near_share(d, k, r):
    lat0 = np.deg2rad(d.blklatdd.mean())
    X = np.c_[d.blklondd.to_numpy() * np.cos(lat0) * FT_PER_DEG, d.blklatdd.to_numpy() * FT_PER_DEG]
    s = d.shop.to_numpy() >= k
    dist = cKDTree(X[s]).query(X)[0]
    res = d.res.to_numpy()
    return float((res * (dist <= r)).sum() / res.sum())


def ols(y, X):
    X = np.c_[np.ones(len(X)), X]
    return np.linalg.lstsq(X, y, rcond=None)[0]


def wavg(v, w):
    return float(np.average(v, weights=w))


def main():
    t = time.time()
    rng = np.random.default_rng(SEED)
    T, H = load_survey()
    D = metro_names()
    D = D[D["CBSA Code"].isin(set(H.HH_CBSA))]
    names = D.drop_duplicates("CBSA Code").set_index("CBSA Code")["CBSA Title"].to_dict()
    B = shop_blocks(dict(zip(D.cty, D["CBSA Code"])))
    print(f"survey {len(H)} households in {H.HH_CBSA.nunique()} metros; {len(B)} blocks ({time.time() - t:.0f}s)",
          flush=True)

    # 3. Calibration on Norfolk city, then every metro.
    perm = json.load(open(os.path.join(OUT, "norfolk_permission.json")))["siting"]
    walk_graph = perm["homes_within_5min_now"] / perm["homes_citywide"]
    city = B[B.tabblk2020.str[:5] == NORFOLK_CITY]
    calib = dict(walk_graph_share=round(walk_graph, 3), lodes_share=round(near_share(city, K, R_FT), 3),
                 grid={f"{k} jobs, {r} ft": round(near_share(city, k, r), 3) for k in (1, 3, 5) for r in (800, 1100, 1320)})

    # 1 and 4. Metro table.
    rows = []
    for c, h in H.groupby("HH_CBSA"):
        w = h.WTHHFIN
        dm = h.dens.notna()
        rows.append(dict(cbsa=c, name=names[c], households=len(h), miles=wavg(h.miles, w), visits=wavg(h.visits, w),
                         walked=wavg(h.walked, w), driven=wavg(h.driven, w),
                         ldens=wavg(np.log(h.dens[dm]), w[dm]), inc=wavg(h.inc.dropna(), w[h.inc.notna()]),
                         rail=bool((h.RAIL == "01").mean() > 0.5),
                         near=near_share(B[B.cbsa == c], K, R_FT), near_alt=near_share(B[B.cbsa == c], K_ALT, R_ALT)))
    M = pd.DataFrame(rows).set_index("cbsa")
    M["walk_share"] = M.walked / M.visits
    print(f"shop access per metro ({time.time() - t:.0f}s)", flush=True)

    # Norfolk's metro, households resampled.
    h = H[H.HH_CBSA == NORFOLK_MSA]
    nb = []
    for _ in range(DRAWS):
        s = h.iloc[rng.integers(0, len(h), len(h))]
        nb.append([wavg(s[c], s.WTHHFIN) for c in ("miles", "visits", "walked", "driven")] + [s.walked @ s.WTHHFIN / (s.visits @ s.WTHHFIN)])
    nb = np.array(nb)
    norfolk = {k: dict(value=round(float(M.loc[NORFOLK_MSA, k]), 3), ci90=[round(float(v), 3) for v in np.percentile(nb[:, i], [5, 95])])
               for i, k in enumerate(("miles", "visits", "walked", "driven", "walk_share"))}

    # 2. Walk share by distance, pooled.
    def by_band(sub):
        sub = sub[sub.TRPMILES >= 0]
        b = pd.cut(sub.TRPMILES, BANDS, labels=BAND_LABELS, right=False)
        out = []
        for lab in BAND_LABELS:
            s = sub[b == lab]
            out.append(dict(band=lab, trips=len(s), share_of_visits=round(float(s.WTTRDFIN.sum() / sub.WTTRDFIN.sum()), 3),
                            walked=round(wavg(s.walk, s.WTTRDFIN), 3), driven=round(wavg(s.car, s.WTTRDFIN), 3)))
        return out
    distance = dict(goods=by_band(T[T.WHYTO == GOODS]), meals=by_band(T[T.WHYTO == MEALS]))

    # Lengths a walked visit could replace, and how long a walked leg takes.
    cg = T[(T.WHYTO == GOODS) & T.car & (T.TRPMILES >= 0)]
    L = dict(low=wavg(cg.TRPMILES[cg.TRPMILES < 2], cg.WTTRDFIN[cg.TRPMILES < 2]),
             central=wavg(cg.TRPMILES[cg.TRPMILES < 5], cg.WTTRDFIN[cg.TRPMILES < 5]),
             high=float(cg.TRPMILES[cg.TRIPPURP == "HBSHOP"].median()))
    wg = T[(T.WHYTO == GOODS) & T.walk & (T.TRVLCMIN > 0)]
    leg_min = float(wg.TRVLCMIN.median())

    # 4. Slopes across metros: per point of share (x100 = per household going from none to a shop within the walk).
    slopes = {}
    for y in ("visits", "walked", "driven", "walk_share", "miles"):
        slopes[y] = {}
        for label, xs in (("alone", ["near"]), ("with density", ["near", "ldens"])):
            yv, X = M[y].to_numpy(), M[xs].to_numpy()
            b = ols(yv, X)[1]
            bs = np.array([ols(yv[i], X[i])[1] for i in (rng.integers(0, len(M), len(M)) for _ in range(DRAWS))])
            slopes[y][label] = dict(per_household=round(float(b), 3), ci90=[round(float(v), 3) for v in np.percentile(bs, [5, 95])],
                                    draws=bs)
    corr = round(float(np.corrcoef(M.near, M.ldens)[0, 1]), 2)
    print(f"slopes ({time.time() - t:.0f}s)", flush=True)

    # Norfolk's metro against the line: how much it walks to shops for its share and density.
    bw = ols(M.walked.to_numpy(), M[["near", "ldens"]].to_numpy())
    predicted = float(bw[0] + bw[1] * M.loc[NORFOLK_MSA, "near"] + bw[2] * M.loc[NORFOLK_MSA, "ldens"])
    as_it_walks = float(M.loc[NORFOLK_MSA, "walked"]) / predicted
    resid = dict(walked=round(float(M.loc[NORFOLK_MSA, "walked"]), 1), predicted=round(predicted, 1),
                 ratio=round(as_it_walks, 3), ratio_ci90=[round(float(v) / predicted, 3) for v in norfolk["walked"]["ci90"]])

    # 5. Norfolk's corner shops, per household reached and in all, in three cases.
    K_ = {r["kind"]: r for r in json.load(open(os.path.join(OUT, "norfolk_permission.json")))["kinds"]}
    occ = K_["streets, no shops"]["households"] / K_["streets, no shops"]["homes"]
    sw = slopes["walked"]["with density"]
    per = np.r_[sw["per_household"], sw["draws"]]                 # walked visits per household reached, and draws
    miles_now = float(M.loc[NORFOLK_MSA, "miles"])
    cases = {"central": dict(walk=SELF_SELECTION, replaces=SUBSTITUTION, each_way=L["low"]),
             "generous": dict(walk=1.0, replaces=1.0, each_way=L["central"]),
             "as Norfolk's metro walks now": dict(walk=as_it_walks, replaces=SUBSTITUTION, each_way=L["low"])}

    def rng90(v, nd=0):
        return dict(value=round(float(v[0]), nd), ci90=[round(float(x), nd) for x in np.percentile(v[1:], [5, 95])])
    per_hh = {}
    for name, c in cases.items():
        walks = per * c["walk"]
        miles = walks * c["replaces"] * 2 * c["each_way"]
        per_hh[name] = dict(**{k: round(v, 3) for k, v in c.items()}, walked_visits=rng90(walks, 1), miles_avoided=rng90(miles),
                            share_of_driving=round(float(miles[0]) / miles_now, 4),
                            tonnes_co2=round(float(miles[0]) * G_CO2_PER_MILE / 1e6, 3),
                            minutes_walked_week=round(float(walks[0]) * 2 * leg_min / 52, 1),
                            share_of_ipcc_2030_cut={g: round(float(miles[0]) / (miles_now * k["2030"]), 3) for g, k in IPCC_CO2_CUT.items()})
    curve = {r["shops"]: r["homes_newly_within_5min"] for r in perm["curve"]}
    scen = []
    for n in (25, 75):
        hh = curve[n] * occ
        row = dict(shops=n, homes=curve[n], households=round(hh), their_driving_now=round(hh * miles_now),
                   tonnes_co2_their_driving_now=round(hh * miles_now * G_CO2_PER_MILE / 1e6))
        for name, c in cases.items():
            walks = hh * per * c["walk"]
            miles = walks * c["replaces"] * 2 * c["each_way"]
            row[name] = dict(walked_visits=rng90(walks), miles_avoided=rng90(miles), tonnes_co2=rng90(miles * G_CO2_PER_MILE / 1e6))
        scen.append(row)
    per_hh["tonnes_co2_driving_now"] = round(miles_now * G_CO2_PER_MILE / 1e6, 2)
    per_hh["miles_driven_now"] = round(miles_now)

    for y in slopes:
        for v in slopes[y].values():
            del v["draws"]
    out = dict(method=__doc__.strip().split("\n\n    python3")[0], calibration=calib, k_jobs=K, r_ft=R_FT,
               norfolk_metro=norfolk, distance=distance, replaced_trip_miles={k: round(v, 2) for k, v in L.items()},
               walked_leg_minutes=leg_min, slopes=slopes, near_density_corr=corr, norfolk_against_the_line=resid,
               households_per_home=round(occ, 3), per_household=per_hh, scenarios=scen,
               borrowed=dict(g_co2_per_mile=G_CO2_PER_MILE, ipcc_co2_cut=IPCC_CO2_CUT, substitution=SUBSTITUTION,
                             self_selection=round(SELF_SELECTION, 3)),
               metros=[dict(cbsa=c, **{k: (round(v, 4) if isinstance(v, float) else v) for k, v in r.items()})
                       for c, r in M.iterrows()])
    with open(os.path.join(OUT, "metros.json"), "w") as f:
        json.dump(out, f, indent=1)
    print(json.dumps({k: out[k] for k in ("norfolk_against_the_line", "per_household", "scenarios")}, indent=1))
    print(f"wrote metros.json ({time.time() - t:.0f}s)")


if __name__ == "__main__":
    main()
