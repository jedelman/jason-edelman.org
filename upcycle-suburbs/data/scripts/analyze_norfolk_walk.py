"""Why does Norfolk's metro walk so little to its shops? The suspects, each tested against the 2017 NHTS.

The climate page found Virginia Beach-Norfolk walking 1.0% of its shop visits, the third-lowest of the survey's 52
metros. Jason's suspect (12-06): petro-masculinity (Daggett 2018). It has to beat the others: the sample itself,
distance, density, the households, the military, heat, and the roads. The paper makes no claim about travel, so it is
tested by proxies only: pickups (the vehicle the paper names), whether men walk less than women, and whether men in
pickup households walk less than the women in them.

Jason, next (12-07): "I think it's a question of concentration." Three readings are tested:
  - shops: are a metro's shop jobs piled into a few big blocks (LODES 2017)?
  - homes: how many of a metro's homes are in tracts dense enough to concentrate people (ACS 2019-23 B25001 over the
    2023 tract gazetteer's land area)?
  - walking: is it concentrated in a few people (the person file's past-week walks)?

And next (12-07): "one armed forces member can change the mood of the whole bar. Two can take over." A mood works on a
room, not on the people who carry it, so it is tested at the level of a place: do civilian tracts walk to work less
when the armed forces live within three miles (ACS 2019-23 B08301 and B23025, all tracts in the 52 metros)?

And next (12-07): "That's the concentration angle. Think like alcohol." Two things follow: a dose-response curve (fine
steps of concentration, to see a threshold and whether it levels off), and dilution (the same scan at radii from 1 to
20 miles, to see how big the room is).

Reads data/raw/nhts17/, data/raw/lodes17/, data/raw/acs/ (fetch_metros.py) and data/output/metros.json
(analyze_metros.py). Writes data/output/norfolk_walk.json. About 40 s.

    python3 data/scripts/analyze_norfolk_walk.py
"""
import json
import os

import numpy as np
import pandas as pd
import statsmodels.api as sm
from scipy.spatial import cKDTree

import analyze_metros as am

HERE = os.path.dirname(__file__)
RAW = os.path.join(HERE, "../raw")
OUTD = os.path.join(HERE, "../output")
NOR = "47260"
WALK, CAR, GOODS = "01", {"03", "04", "05", "06", "18"}, "11"
PICKUP = "04"
INC = {"01": 5, "02": 12.5, "03": 20, "04": 30, "05": 42.5, "06": 62.5, "07": 87.5, "08": 112.5, "09": 137.5,
       "10": 175, "11": 225}
Z90 = 1.645
BIG_BLOCK, SMALL_BLOCK = 100, (5, 20)   # shop jobs in a block: a big box or mall block; a corner-shop block
DENSE = 4000                            # homes per square mile of land: a concentrated tract
SEED = 2026
RING_MI = 3                             # the armed forces within this many miles of a tract, its own excluded
ARMED_BINS = [-1, 0.005, 0.02, 0.05, 1]
ARMED_LABELS = ["under 0.5%", "0.5-2%", "2-5%", "5% or more"]
BASE_TRACT = 0.20                       # tracts with more of their adults in the armed forces are bases; dropped
DOSE_BINS = [-1, 0.001, 0.0025, 0.005, 0.01, 0.02, 0.035, 0.05, 0.1, 1]
DOSE_LABELS = ["under 0.1%", "0.1-0.25%", "0.25-0.5%", "0.5-1%", "1-2%", "2-3.5%", "3.5-5%", "5-10%", "10% or more"]
RADII_MI = [1, 2, 3, 5, 8, 12, 20]
BAND = (0.01, 0.05)                     # the band where the dose curve dips


def wmean(x, w):
    return float(np.sum(x * w) / np.sum(w))


def load():
    d = os.path.join(RAW, "nhts17")
    T = pd.read_csv(os.path.join(d, "trippub.csv"),
                    usecols=["HOUSEID", "PERSONID", "TRPTRANS", "TRPMILES", "WHYTO", "WTTRDFIN", "HH_CBSA", "R_SEX_IMP",
                             "R_AGE_IMP", "VEHTYPE", "TDAYDATE", "HHVEHCNT", "DRVRCNT", "HHFAMINC", "OBRESDN",
                             "DBRESDN", "HOMEOWN"],
                    dtype={"HOUSEID": str, "TRPTRANS": str, "WHYTO": str, "HH_CBSA": str, "VEHTYPE": str,
                           "HHFAMINC": str, "TDAYDATE": str, "HOMEOWN": str})
    T = T[(T.HH_CBSA != "XXXXX") & (T.WHYTO == GOODS) & (T.TRPMILES > 0)].copy()
    T["walk"] = (T.TRPTRANS == WALK).astype(float)
    T["car"] = T.TRPTRANS.isin(CAR).astype(float)
    H = pd.read_csv(os.path.join(d, "hhpub.csv"), usecols=["HOUSEID", "WTHHFIN", "HH_CBSA", "HHSTATE"],
                    dtype={"HOUSEID": str, "HH_CBSA": str})
    V = pd.read_csv(os.path.join(d, "vehpub.csv"), usecols=["HOUSEID", "VEHTYPE", "HH_CBSA"],
                    dtype={"HOUSEID": str, "VEHTYPE": str, "HH_CBSA": str})
    V = V[V.HH_CBSA != "XXXXX"].merge(H[["HOUSEID", "WTHHFIN"]])
    P = pd.read_csv(os.path.join(d, "perpub.csv"),
                    usecols=["HOUSEID", "NWALKTRP", "WALK4EX", "WALK_DEF", "WALK_GKQ", "WTPERFIN", "R_AGE_IMP", "HH_CBSA"],
                    dtype={"HOUSEID": str, "HH_CBSA": str})
    P = P[(P.HH_CBSA != "XXXXX") & (P.R_AGE_IMP >= 16)]
    T["pickup_hh"] = T.HOUSEID.isin(V[V.VEHTYPE == PICKUP].HOUSEID).astype(float)
    return T, H, V, P


def rank(s, key=NOR):
    """1 = lowest."""
    s = s.dropna()
    return dict(value=round(float(s[key]), 4), rank=int(s.rank(method="min")[key]), of=int(len(s)),
                median=round(float(s.median()), 4))


def metro_table(T, V, P):
    R = {}
    for c, d in T.groupby("HH_CBSA"):
        le1 = d[d.TRPMILES <= 1]
        drv = d[d.car == 1]
        R[c] = dict(walk=wmean(d.walk, d.WTTRDFIN), walk_unweighted=d.walk.mean(),
                    within_half_mile=wmean((d.TRPMILES <= 0.5).astype(float), d.WTTRDFIN),
                    walk_le1_men=wmean(le1.walk[le1.R_SEX_IMP == 1], le1.WTTRDFIN[le1.R_SEX_IMP == 1]),
                    walk_le1_women=wmean(le1.walk[le1.R_SEX_IMP == 2], le1.WTTRDFIN[le1.R_SEX_IMP == 2]),
                    pickup_of_driven=wmean((drv.VEHTYPE == PICKUP).astype(float), drv.WTTRDFIN))
    R = pd.DataFrame(R).T
    for c, d in V.groupby("HH_CBSA"):
        R.loc[c, "pickup_of_vehicles"] = wmean((d.VEHTYPE == PICKUP).astype(float), d.WTHHFIN)
    W = P[(P.NWALKTRP == 0) | ((P.NWALKTRP > 0) & (P.WALK4EX >= 0))].copy()
    W["other"] = (W.NWALKTRP - W.WALK4EX.clip(lower=0)).clip(lower=0)
    for c, d in W.groupby("HH_CBSA"):
        R.loc[c, "week_walks"] = wmean(d.NWALKTRP, d.WTPERFIN)
        R.loc[c, "week_walks_not_exercise"] = wmean(d.other, d.WTPERFIN)
        R.loc[c, "any_walk_not_exercise"] = wmean((d.other > 0).astype(float), d.WTPERFIN)
        R.loc[c, "persons"] = len(d)
    for c, d in P.groupby("HH_CBSA"):
        a, b = d[d.WALK_DEF > 0], d[d.WALK_GKQ > 0]
        R.loc[c, "cite_no_sidewalks"] = wmean(a.WALK_DEF.isin([3, 5, 6, 7]).astype(float), a.WTPERFIN)
        R.loc[c, "cite_traffic_or_crossings"] = wmean(b.WALK_GKQ.isin([1, 2, 4, 5, 6, 7]).astype(float), b.WTPERFIN)
    A = pd.read_csv(os.path.join(RAW, "acs", "acsdt5y2023-b23025.dat"), sep="|", dtype=str)
    A = A[A.GEO_ID.str.startswith("310M")]
    A = A.set_index(A.GEO_ID.str[-5:])
    R["armed_forces"] = (A.B23025_E006.astype(float) / A.B23025_E001.astype(float)).reindex(R.index)
    return R


def pooled(T):
    D = T.copy()
    D["log_miles"] = np.log(D.TRPMILES.clip(0.05, 50))
    D["log_miles2"] = D.log_miles ** 2
    D["male"] = (D.R_SEX_IMP == 1).astype(float)
    D["age_65_up"] = (D.R_AGE_IMP >= 65).astype(float)
    D["age_under_25"] = (D.R_AGE_IMP < 25).astype(float)
    D["log_income"] = np.log(D.HHFAMINC.map(INC))
    D["cars_per_driver"] = (D.HHVEHCNT / D.DRVRCNT.clip(lower=1)).clip(upper=3)
    D["no_car"] = (D.HHVEHCNT == 0).astype(float)
    D["log_density_from"] = np.log(D.OBRESDN.where(D.OBRESDN > 0))
    D["log_density_to"] = np.log(D.DBRESDN.where(D.DBRESDN > 0))
    D["renter"] = (D.HOMEOWN == "02").astype(float)
    D["summer"] = D.TDAYDATE.str[-2:].isin(["06", "07", "08", "09"]).astype(float)
    D["norfolk"] = (D.HH_CBSA == NOR).astype(float)
    D["norfolk_x_male"] = D.norfolk * D.male
    D["pickup_x_male"] = D.pickup_hh * D.male
    D = D.dropna(subset=["log_income", "log_density_from", "log_density_to"])
    w = D.WTTRDFIN / D.WTTRDFIN.mean()
    groups = pd.factorize(D.HOUSEID)[0]
    dist = ["log_miles", "log_miles2"]
    dens = ["log_density_from", "log_density_to"]
    hh = ["log_income", "cars_per_driver", "no_car", "renter", "age_65_up", "age_under_25", "male", "summer"]
    specs = [("Norfolk alone", []), ("same trip distance", dist), ("and density at both ends", dist + dens),
             ("and the household", dist + dens + hh), ("and a pickup in the household", dist + dens + hh + ["pickup_hh"]),
             ("and men, in pickup households and in Norfolk", dist + dens + hh + ["pickup_hh", "pickup_x_male",
                                                                                   "norfolk_x_male"])]
    out = []
    for name, X in specs:
        f = sm.GLM(D.walk, sm.add_constant(D[["norfolk"] + X]), family=sm.families.Binomial(), var_weights=w).fit(
            cov_type="cluster", cov_kwds={"groups": groups})
        terms = {}
        for k in ["norfolk"] + [x for x in X if x in ("pickup_hh", "pickup_x_male", "norfolk_x_male", "male", "summer",
                                                      "cars_per_driver")]:
            b, se = f.params[k], f.bse[k]
            terms[k] = dict(odds_ratio=round(float(np.exp(b)), 2), ci90=[round(float(np.exp(b - Z90 * se)), 2),
                            round(float(np.exp(b + Z90 * se)), 2)], p=round(float(f.pvalues[k]), 3))
        out.append(dict(controls=name, **terms))
    return dict(trips=int(len(D)), norfolk_trips=int(D.norfolk.sum()), models=out)


def leave_norfolk_out(R, M):
    R = R.join(M[["walk_share", "near", "ldens"]])
    out = []
    for extra in [[], ["within_half_mile"], ["pickup_of_vehicles"], ["armed_forces"]]:
        X = ["near", "ldens"] + extra
        D = R.dropna(subset=X + ["walk_share"])
        tr = D.drop(NOR)
        f = sm.OLS(tr.walk_share, sm.add_constant(tr[X])).fit()
        pred = float(f.predict(sm.add_constant(D[X], has_constant="add").loc[[NOR]]).iloc[0])
        out.append(dict(added=extra[0] if extra else None, norfolk_predicted=round(pred, 4),
                        **({"coef": round(float(f.params[extra[0]]), 3), "p": round(float(f.pvalues[extra[0]]), 3)}
                           if extra else {})))
    return dict(norfolk_actual=round(float(R.loc[NOR, "walk_share"]), 4), fits=out)


def top_share(x, w, top=0.10):
    """Share of the total made by the top `top` of people, weighted."""
    o = np.argsort(-x)
    cw = np.cumsum(w[o]) / w.sum()
    cx = np.cumsum((x * w)[o]) / (x * w).sum()
    return float(cx[np.searchsorted(cw, top)])


def concentration(R, P, M):
    """The three readings of 'concentration', per metro, and what each does to the line's prediction for Norfolk."""
    # shops: LODES 2017 shop jobs by block, in the same metros as analyze_metros.py
    D = am.metro_names()
    D = D[D["CBSA Code"].isin(set(M.index))]
    B = am.shop_blocks(dict(zip(D.cty, D["CBSA Code"])))
    for c, d in B.groupby("cbsa"):
        s = d.shop.to_numpy()
        pos = s[s > 0]
        R.loc[c, "shop_typical_block"] = float((pos ** 2).sum() / pos.sum())   # the block the average shop worker is in
        R.loc[c, "shop_big_share"] = float(s[s >= BIG_BLOCK].sum() / s.sum())
        R.loc[c, "near_small_shop"] = am.near_share(d.assign(shop=np.where((s >= SMALL_BLOCK[0]) & (s < SMALL_BLOCK[1]),
                                                                           s, 0)), SMALL_BLOCK[0], am.R_FT)
    # homes: ACS housing units over tract land area. Connecticut's tracts now sit in planning regions, so Hartford's
    # 2013 counties find none.
    hu = pd.read_csv(os.path.join(RAW, "acs", "acsdt5y2023-b25001.dat"), sep="|", dtype=str)
    hu = hu[hu.GEO_ID.str.startswith("1400000US")]
    hu = pd.DataFrame({"tract": hu.GEO_ID.str[-11:], "units": hu.B25001_E001.astype(float)})
    gz = pd.read_csv(os.path.join(RAW, "acs", "2023_Gaz_tracts_national.txt"), sep="\t", dtype={"GEOID": str})
    gz.columns = [c.strip() for c in gz.columns]
    t = hu.merge(gz[["GEOID", "ALAND_SQMI"]].rename(columns={"GEOID": "tract"}))
    t["cbsa"] = t.tract.str[:5].map(dict(zip(D.cty, D["CBSA Code"])))
    t = t[t.cbsa.notna() & (t.ALAND_SQMI > 0) & (t.units > 0)]
    t["dens"] = t.units / t.ALAND_SQMI
    for c, d in t.groupby("cbsa"):
        u = d.units
        R.loc[c, "homes_dense"] = float(u[d.dens >= DENSE].sum() / u.sum())
        R.loc[c, "homes_half_dense"] = float(u[d.dens >= DENSE / 2].sum() / u.sum())
        R.loc[c, "homes_mean_log_density"] = float(np.average(np.log(d.dens), weights=u))
    R["dense_of_half_dense"] = R.homes_dense / R.homes_half_dense
    # walking: past-week walks that weren't for exercise, adults 16+
    W = P[(P.NWALKTRP == 0) | ((P.NWALKTRP > 0) & (P.WALK4EX >= 0))].copy()
    W["other"] = (W.NWALKTRP - W.WALK4EX.clip(lower=0)).clip(lower=0)
    for c, d in W.groupby("HH_CBSA"):
        R.loc[c, "walks_by_top_tenth"] = top_share(d.other.to_numpy(), d.WTPERFIN.to_numpy())
        R.loc[c, "walks_by_top_tenth_unweighted"] = top_share(d.other.to_numpy(), np.ones(len(d)))
        R.loc[c, "walks_per_walker"] = float(d.other @ d.WTPERFIN / d.WTPERFIN[d.other > 0].sum())
    N = W[W.HH_CBSA == NOR]
    g = {h: d for h, d in N.groupby("HOUSEID")}
    hh = list(g)
    rng = np.random.default_rng(SEED)
    boot = [top_share(d.other.to_numpy(), d.WTPERFIN.to_numpy())
            for d in (pd.concat([g[h] for h in rng.choice(hh, len(hh))]) for _ in range(1000))]
    # does each reading predict walking across metros, and move the line's prediction for Norfolk?
    Z = R.join(M[["walk_share", "near", "ldens"]])
    fits = []
    for extra in [[], ["shop_big_share"], ["near_small_shop"], ["homes_dense"]]:
        X = ["near", "homes_mean_log_density"] + extra
        z = Z.dropna(subset=X + ["walk_share"])
        tr = z.drop(NOR)
        f = sm.OLS(tr.walk_share, sm.add_constant(tr[X])).fit(cov_type="HC1")
        fa = sm.OLS(z.walk_share, sm.add_constant(z[X])).fit(cov_type="HC1")
        pred = float(f.predict(sm.add_constant(z[X], has_constant="add").loc[[NOR]]).iloc[0])
        fits.append(dict(added=extra[0] if extra else None, metros=int(len(z)), norfolk_predicted=round(pred, 4),
                         r2_all=round(float(fa.rsquared), 2),
                         coefs={k: dict(coef=round(float(fa.params[k]), 3), p=round(float(fa.pvalues[k]), 3)) for k in X}))
    rho = Z[["walk_share", "near", "homes_mean_log_density", "homes_dense", "shop_big_share", "walks_by_top_tenth"]] \
        .astype(float).corr(method="spearman")["walk_share"].round(2).drop("walk_share").to_dict()
    return dict(
        shops=dict(typical_block=rank(R.shop_typical_block), big_share=rank(R.shop_big_share),
                   near_any_shop=rank(Z.near), near_small_shop=rank(R.near_small_shop),
                   near_only_bigger_shops=rank(Z.near - R.near_small_shop),
                   small_of_near=rank(R.near_small_shop / Z.near),
                   big_block_jobs=BIG_BLOCK, small_block_jobs=list(SMALL_BLOCK)),
        homes=dict(dense_homes_per_sq_mi=DENSE, homes_dense=rank(R.homes_dense), homes_half_dense=rank(R.homes_half_dense),
                   dense_of_half_dense=rank(R.dense_of_half_dense), mean_log_density=rank(R.homes_mean_log_density),
                   missing=[M.loc[c, "name"] for c in R.index[R.homes_dense.isna()]]),
        walking=dict(walks_by_top_tenth=rank(R.walks_by_top_tenth),
                     walks_by_top_tenth_ci90=[round(float(v), 3) for v in np.percentile(boot, [5, 95])],
                     walks_by_top_tenth_unweighted=rank(R.walks_by_top_tenth_unweighted),
                     walks_per_walker=rank(R.walks_per_walker)),
        spearman_with_walk_share=rho, fits=fits)


def acs_tracts(cols_by_table):
    out = None
    for t, cols in cols_by_table.items():
        d = pd.read_csv(os.path.join(RAW, "acs", f"acsdt5y2023-{t}.dat"), sep="|", dtype=str, usecols=["GEO_ID"] + cols)
        d = d[d.GEO_ID.str.startswith("1400000US")]
        d = d.set_index(d.GEO_ID.str[-11:]).drop(columns="GEO_ID").apply(pd.to_numeric, errors="coerce")
        out = d if out is None else out.join(d)
    gz = pd.read_csv(os.path.join(RAW, "acs", "2023_Gaz_tracts_national.txt"), sep="\t", dtype={"GEOID": str})
    gz.columns = [c.strip() for c in gz.columns]
    return out.join(gz.set_index("GEOID")[["ALAND_SQMI", "INTPTLAT", "INTPTLONG"]], how="inner")


def military_nearby(M):
    """Walking to work by civilian tracts, against the armed forces share of the adults within RING_MI miles."""
    D = am.metro_names()
    T = acs_tracts({"b08301": ["B08301_E001", "B08301_E019", "B08301_E021"], "b23025": ["B23025_E001", "B23025_E006"],
                    "b19013": ["B19013_E001"], "b25001": ["B25001_E001"]})
    T["cbsa"] = T.index.str[:5].map(dict(zip(D.cty, D["CBSA Code"])))
    T = T[T.cbsa.isin(M.index) & (T.ALAND_SQMI > 0)].copy()
    T["commuters"] = T.B08301_E001 - T.B08301_E021
    T["walk"] = T.B08301_E019 / T.commuters
    T["own_armed"] = T.B23025_E006 / T.B23025_E001
    T["log_density"] = np.log((T.B25001_E001 / T.ALAND_SQMI).clip(lower=1))
    T["log_income"] = np.log(T.B19013_E001.where(T.B19013_E001 > 0))
    for r in RADII_MI:
        T[f"armed_{r}mi"] = np.nan
    for _, d in T.groupby("cbsa"):
        lat0 = np.deg2rad(d.INTPTLAT.mean())
        X = np.c_[d.INTPTLONG * np.cos(lat0) * 69.17, d.INTPTLAT * 69.0]
        arm, pop = d.B23025_E006.to_numpy(), d.B23025_E001.to_numpy()
        tree = cKDTree(X)
        for r in RADII_MI:
            nb = tree.query_ball_point(X, r)
            # no other tract within the circle is no measurement, not zero armed forces
            T.loc[d.index, f"armed_{r}mi"] = [(arm[n].sum() - arm[k]) / (pop[n].sum() - pop[k])
                                              if pop[n].sum() - pop[k] > 0 else np.nan for k, n in enumerate(nb)]
    T["near_armed"] = T[f"armed_{RING_MI}mi"]
    # one sample for every radius: tracts with another tract within the smallest circle, so each exposure is measured
    S = T[(T.commuters >= 100) & (T.own_armed <= BASE_TRACT) & T.log_income.notna() & T.walk.notna()].dropna(
        subset=[f"armed_{r}mi" for r in RADII_MI]).copy()
    S["bin"] = pd.cut(S.near_armed, ARMED_BINS, labels=ARMED_LABELS)
    bins = pd.get_dummies(S.bin, prefix="near", drop_first=True, dtype=float)
    S = S.join(bins)
    ctl = ["own_armed", "log_density", "log_income"]

    def fit(d, label):
        Z = sm.add_constant(d[list(bins.columns) + ctl].join(pd.get_dummies(d.cbsa, prefix="m", drop_first=True, dtype=float)))
        f = sm.WLS(d.walk, Z, weights=d.commuters).fit(cov_type="cluster", cov_kwds={"groups": pd.factorize(d.cbsa)[0]})
        return dict(sample=label, tracts=int(len(d)), steps={b.replace("near_", ""): dict(
            points=round(100 * float(f.params[b]), 2), ci90=[round(100 * float(f.params[b] - Z90 * f.bse[b]), 2),
                                                             round(100 * float(f.params[b] + Z90 * f.bse[b]), 2)],
            p=round(float(f.pvalues[b]), 3)) for b in bins.columns})

    def wls(d, extra):
        Z = sm.add_constant(d[ctl].join(pd.get_dummies(d.cbsa, prefix="m", drop_first=True, dtype=float)).join(extra))
        return sm.WLS(d.walk, Z, weights=d.commuters).fit(cov_type="cluster", cov_kwds={"groups": pd.factorize(d.cbsa)[0]})

    def pts(f, c):
        return dict(points=round(100 * float(f.params[c]), 2), ci90=[round(100 * float(f.params[c] - Z90 * f.bse[c]), 2),
                    round(100 * float(f.params[c] + Z90 * f.bse[c]), 2)], p=round(float(f.pvalues[c]), 3))

    # think like alcohol, 1: the dose-response curve
    dose = pd.cut(S.near_armed, DOSE_BINS, labels=DOSE_LABELS)
    DB = pd.get_dummies(dose, prefix="dose", drop_first=True, dtype=float)
    curves = {}
    for label, d in (("all", S), ("own tract 2% or less armed", S[S.own_armed <= 0.02]),
                     ("without Norfolk and San Diego", S[~S.cbsa.isin([NOR, "41740"])])):
        cols = [c for c in DB.columns if DB.loc[d.index, c].sum() >= 20]
        f = wls(d, DB.loc[d.index, cols])
        curves[label] = {c.replace("dose_", ""): dict(**pts(f, c), tracts=int(DB.loc[d.index, c].sum()),
                                                      norfolk_tracts=int(DB.loc[d.index[d.cbsa == NOR], c].sum()))
                         for c in cols}
    ref = S[dose == DOSE_LABELS[0]]
    # think like alcohol, 2: dilution. The band where the curve dips, and above it, at each radius
    room = []
    for r in RADII_MI:
        e = S[f"armed_{r}mi"]
        extra = pd.DataFrame({"band": ((e >= BAND[0]) & (e < BAND[1])).astype(float), "above": (e >= BAND[1]).astype(float)})
        f = wls(S, extra)
        room.append(dict(radius_mi=r, band=pts(f, "band"), above=pts(f, "above"), band_tracts=int(extra.band.sum()),
                         above_tracts=int(extra.above.sum())))
    base = S[S.bin == ARMED_LABELS[0]]
    within = {}
    for c in (NOR, "41740"):
        d = S[S.cbsa == c]
        within[M.loc[c, "name"]] = {str(b): dict(tracts=int(len(z)), walk=round(float(np.average(z.walk, weights=z.commuters)), 4))
                                    for b, z in d.groupby("bin", observed=True)}
    return dict(ring_miles=RING_MI, base_tract_cutoff=BASE_TRACT, outcome="walked to work, of commuters (B08301)",
                sample="tracts with 100+ commuters and another tract within 1 mile, bases dropped",
                controls="own tract's armed share, log homes per sq mi, log median household income, metro",
                walk_under_half_percent=round(float(np.average(base.walk, weights=base.commuters)), 4),
                fits=[fit(S, "all 52 metros"), fit(S[~S.cbsa.isin([NOR, "41740"])], "without Norfolk and San Diego"),
                      fit(S[S.log_density < np.log(DENSE)], "tracts under 4,000 homes a square mile")],
                norfolk_tracts_by_ring=S[S.cbsa == NOR].bin.value_counts().reindex(ARMED_LABELS).astype(int).to_dict(),
                norfolk_median_near_armed=round(float(S[S.cbsa == NOR].near_armed.median()), 4),
                all_median_near_armed=round(float(S.near_armed.median()), 4),
                within_metro=within,
                dose_curve=dict(radius_mi=RING_MI, walk_under_0_1_percent=round(float(np.average(ref.walk, weights=ref.commuters)), 4),
                                curves=curves),
                dilution=dict(band=[BAND[0], BAND[1]], against="under 1%", radii=room))


def main():
    T, H, V, P = load()
    J = json.load(open(os.path.join(OUTD, "metros.json")))
    M = pd.DataFrame(J["metros"]).set_index("cbsa")
    R = metro_table(T, V, P)
    N = T[T.HH_CBSA == NOR]
    walked = N[N.walk == 1]
    per_hh = walked.groupby("HOUSEID").size().sort_values(ascending=False)
    nh = H[H.HH_CBSA == NOR]
    sample = dict(households=int(len(nh)), households_in_nc=int((nh.HHSTATE == "NC").sum()),
                  shop_trips=int(len(N)), walked_shop_trips=int(len(walked)), walking_households=int(len(per_hh)),
                  most_from_one_household=int(per_hh.iloc[0]),
                  walker_ages=[int(walked.R_AGE_IMP.min()), int(walked.R_AGE_IMP.max())],
                  walked_by_men=int((walked.R_SEX_IMP == 1).sum()), walked_by_women=int((walked.R_SEX_IMP == 2).sum()),
                  weighted=rank(R.walk), unweighted=rank(R.walk_unweighted))
    armed = R.armed_forces.dropna().sort_values(ascending=False)
    out = dict(
        sample=sample,
        distance=dict(within_half_mile=rank(R.within_half_mile)),
        pooled=pooled(T),
        leave_norfolk_out=leave_norfolk_out(R, M),
        pickups=dict(of_vehicles=rank(R.pickup_of_vehicles), of_driven_shop_trips=rank(R.pickup_of_driven),
                     highest={M.loc[c, "name"]: round(float(v), 3) for c, v in
                              R.pickup_of_vehicles.sort_values(ascending=False).head(3).items()}),
        men_and_women=dict(walk_le1_men=rank(R.walk_le1_men), walk_le1_women=rank(R.walk_le1_women)),
        military=dict(armed_forces=rank(R.armed_forces),
                      next={M.loc[c, "name"]: round(float(v), 3) for c, v in armed.iloc[1:3].items()},
                      san_diego_walk_share=round(float(R.loc["41740", "walk"]), 3),
                      missing=[M.loc[c, "name"] for c in R.index[R.armed_forces.isna()]]),
        heat=dict(southern_walk_share={M.loc[c, "name"]: round(float(R.loc[c, "walk"]), 3) for c in
                                       ("26420", "33100", "45300", "35380")}),
        past_week=dict(persons=int(R.loc[NOR, "persons"]), walks=rank(R.week_walks),
                       walks_not_exercise=rank(R.week_walks_not_exercise),
                       any_walk_not_exercise=rank(R.any_walk_not_exercise)),
        barriers=dict(cite_no_sidewalks=rank(R.cite_no_sidewalks),
                      cite_traffic_or_crossings=rank(R.cite_traffic_or_crossings)),
        concentration=concentration(R, P, M),
        military_nearby=military_nearby(M),
        source_paper="Daggett, C. (2018). Petro-masculinity: Fossil Fuels and Authoritarian Desire. Millennium 47(1) "
                     "25-44. doi:10.1177/0305829818775817")
    with open(os.path.join(OUTD, "norfolk_walk.json"), "w") as f:
        json.dump(out, f, indent=1)
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
