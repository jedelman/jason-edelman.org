"""Are the density curves confounded by cars? Shops per person against density, holding cars and income apart.

Jason (12-12): "I'm wondering if some of these shop density figures are confounded by driving cost and behavior".

The viability model (density_viability.py) reads, for each kind of place, how many establishments per 100,000
residents US counties keep at each population-weighted density (PWD). Dense counties are also the ones with few cars,
so the curve could be measuring cars as much as density. If having fewer cars, at the same density and income, means
more of a kind per person, the curve understates what a car-free place keeps and the thresholds are too high; if it
means fewer, they are too low.

The test, for each kind: a Poisson fit of establishments on people (as an offset, so it is a rate per person), a quartic
in log PWD (the density curve itself), vehicles per household, log median household income and people per household
(smaller households own fewer vehicles each, so without it the car measure picks up household size):

    est = people * exp(s(log PWD) + beta * vehicles per household + gamma * log income + delta * household size)

exp(-beta * 0.5) is the rate ratio for half a vehicle fewer per household at the same density and income. Four fits:
  1. counties, all of them;
  2. counties, with a fixed effect for each state, which takes out what differs by state: the price of gasoline and
     of insurance, state rules, climate;
  3. metro areas, where shoppers who cross a county line to a mall stay inside the unit;
  4. counties with 50,000 people or more;
  5. ZIP codes inside metro areas, with a fixed effect for each metro: the same gasoline, the same insurance market,
     the same transit agency, so what is left is whether the car-light neighbourhoods of a metro keep more of a kind
     per resident than its car-heavy ones at the same density and income. Density here is the ZIP's own (people per
     km2 of land). It leans both ways: shoppers who drive in to a strip in a car-heavy ZIP count against the car-light
     ones, and downtowns, which are car-light, draw the whole metro to their museums, theaters and hospitals. Read it
     for everyday places, not for those.
ZIPs and counties where there are more than six people to a household (a prison, a base, a campus) are left out.
Standard errors are robust (HC1), clustered by state in fit 2 and by metro in fit 5.

Does the car effect grow with density? For a few everyday kinds, fits 1 and 5 again with vehicles x log density added,
reported as the rate ratio for half a vehicle fewer at several densities (by_density in the output).

Inputs: ACS 2019-2023 5-year B25044 (tenure by vehicles available) and B19013 (median household income) for counties
and metro areas, from the Census Bureau's table-based summary files, kept with the other ACS files in
data/raw/density/acs/; County Business Patterns 2022 by county and by metro; people and PWD as density_measure.py builds
them.

    python3 -I data/scripts/density_cars.py      # writes data/output/density_cars.json
"""
import collections, csv, json, os, sys
import numpy as np
import pandas as pd
import statsmodels.api as sm

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import density_measure as D

DATA = os.path.join(HERE, "..")
ACS = os.path.join(DATA, "raw", "density", "acs")
OUT = os.path.join(DATA, "output", "density_cars.json")
STEP = 0.5          # vehicles per household: the step a rate ratio is reported for


def acs(table, prefixes):
    rows = {}
    with open(os.path.join(ACS, f"acsdt5y2023-{table}.dat")) as f:
        head = next(f).rstrip("\n").split("|")
        for line in f:
            v = line.rstrip("\n").split("|")
            if v[0].startswith(prefixes):
                rows[v[0]] = dict(zip(head, v))
    return rows


def num(x):
    try:
        return float(x)
    except ValueError:
        return np.nan


def cars_income(prefix):
    """Vehicles per household (5 or more counted as 5), share of households with none, and median household income."""
    V = acs("b25044", (prefix,)); I = acs("b19013", (prefix,))
    out = {}
    for g, r in V.items():
        hh = num(r["B25044_E001"])
        if not hh or hh <= 0:
            continue
        owner = [num(r[f"B25044_E{i:03d}"]) for i in range(3, 9)]
        renter = [num(r[f"B25044_E{i:03d}"]) for i in range(10, 16)]
        veh = sum(k * (a + b) for k, (a, b) in enumerate(zip(owner, renter)))
        inc = num(I.get(g, {}).get("B19013_E001", "x"))
        out[g[9:]] = dict(households=hh, vehicles=veh, vph=veh / hh, none=(owner[0] + renter[0]) / hh, income=inc)
    return out


def cbp(path, key):
    want = {c: k for k, _, cs in D.KINDS for c in cs}
    est = collections.defaultdict(lambda: collections.defaultdict(float))
    emp = collections.defaultdict(lambda: collections.defaultdict(float))
    with open(path, encoding="latin-1") as f:
        for r in csv.DictReader(f):
            k = want.get(r["naics"])
            if k:
                u = key(r)
                est[k][u] += float(r["est"]); emp[k][u] += float(r["emp"] or 0)
    return est, emp


CAR = os.environ.get("CAR", "vph")      # the car measure: vehicles per household (default) or per person ("vpp")


def design(df):
    z = np.log(df["pwd"].values); z = (z - z.mean()) / z.std()
    X = pd.DataFrame({"const": 1.0, "z": z, "z2": z ** 2, "z3": z ** 3, "z4": z ** 4,
                      "vph": df[CAR].values, "loginc": np.log(df["income"].values),
                      "hhsize": (df["pop"] / df["households"]).values}, index=df.index)
    return X


def fit(y, X, offset, groups=None):
    m = sm.GLM(y, X, family=sm.families.Poisson(), offset=offset)
    if groups is None:
        r = m.fit(cov_type="HC1")
    else:
        r = m.fit(cov_type="cluster", cov_kwds={"groups": groups})
    b = r.params["vph"]; lo, hi = r.conf_int().loc["vph"]
    return dict(beta=float(b), rr_half_fewer=float(np.exp(-STEP * b)),
                rr_ci=[float(np.exp(-STEP * hi)), float(np.exp(-STEP * lo))],
                income_elasticity=float(r.params["loginc"]), n=int(len(y)),
                pearson_disp=float(r.pearson_chi2 / r.df_resid))


def zips(people, tracts, metro):
    """ZCTAs in metro areas with 2,000 people or more: people, land, cars, income, and the metro each falls in."""
    from scipy.spatial import cKDTree
    zk = pd.read_csv(os.path.join(DATA, "raw", "density", "gaz", "2023_Gaz_zcta_national.txt"), sep="\t", dtype=str)
    zk.columns = [c.strip() for c in zk.columns]
    tg = pd.read_csv(os.path.join(DATA, "raw", "density", "gaz", "2023_Gaz_tracts_national.txt"), sep="\t", dtype=str)
    tg.columns = [c.strip() for c in tg.columns]
    tg = tg.merge(tracts[["tract", "cbsa"]], left_on="GEOID", right_on="tract", how="left")
    tree = cKDTree(np.c_[tg["INTPTLAT"].astype(float), tg["INTPTLONG"].astype(float)])
    _, ix = tree.query(np.c_[zk["INTPTLAT"].astype(float), zk["INTPTLONG"].astype(float)])
    zk["cbsa"] = tg["cbsa"].values[ix]
    zi = cars_income("860Z200US")
    Z = pd.DataFrame({"zip": zk["GEOID"], "cbsa": zk["cbsa"], "km2": zk["ALAND"].astype(float) / 1e6})
    Z["pop"] = Z["zip"].map(lambda g: people.get("860Z200US" + g, 0.0))
    for k in ("vph", "income", "households"):
        Z[k] = Z["zip"].map(lambda g: zi.get(g, {}).get(k, np.nan))
    metros = set(metro.index[metro["metro"]])
    Z = Z[Z["cbsa"].isin(metros) & (Z["pop"] >= 2000) & (Z["km2"] > 0) & Z["vph"].notna() & (Z["income"] > 0)
          & (Z["households"] > 0)].set_index("zip")
    Z = Z[Z["pop"] / Z["households"] <= 6]          # drop ZIPs that are mostly a prison, a base or a campus
    Z["pwd"] = Z["pop"] / Z["km2"]
    est = collections.defaultdict(lambda: collections.defaultdict(float))
    want = {c: k for k, _, cs in D.KINDS for c in cs}
    with open(os.path.join(DATA, "raw", "density", "zbp", "zbp22detail.txt"), encoding="latin-1") as f:
        for r in csv.DictReader(f):
            k = want.get(r["naics"])
            if k:
                est[k][r["zip"]] += float(r["est"])
    return Z, est


def fit_fe(y, X, offset, groups, iters=60):
    """Poisson with a fixed effect per group, without dummies: alternate the group effects (closed form given beta) and
    the slopes (a GLM with the effects in the offset) until they settle. Errors clustered by group."""
    g = pd.Series(groups); fe = np.zeros(len(y)); ys = pd.Series(y).groupby(g.values).transform("sum").values
    beta = None
    for _ in range(iters):
        r = sm.GLM(y, X, family=sm.families.Poisson(), offset=offset + fe).fit(start_params=beta)
        mu0 = np.exp(X.values @ r.params.values + offset)
        den = pd.Series(mu0).groupby(g.values).transform("sum").values
        new = np.log(np.where(ys > 0, ys, 1e-9) / den)
        done = beta is not None and np.max(np.abs(r.params.values - beta)) < 1e-7
        beta, fe = r.params.values, new
        if done:
            break
    r = sm.GLM(y, X, family=sm.families.Poisson(), offset=offset + fe).fit(cov_type="cluster", cov_kwds={"groups": groups})
    b = r.params["vph"]; lo, hi = r.conf_int().loc["vph"]
    return dict(beta=float(b), rr_half_fewer=float(np.exp(-STEP * b)),
                rr_ci=[float(np.exp(-STEP * hi)), float(np.exp(-STEP * lo))],
                income_elasticity=float(r.params["loginc"]), n=int(len(y)), pearson_disp=float(r.pearson_chi2 / r.df_resid))


BY_DENSITY = ["Supermarket", "Pharmacy", "Child care", "Convenience store", "Full-service restaurant", "Car wash"]


def with_interaction(df):
    X = design(df)
    X["vph_x_logd"] = X["vph"] * (np.log(df["pwd"].values) - np.log(1000))     # the car effect at 1,000 a km2, then per e-fold
    return X


def rr_at(r, d):
    names = list(r.params.index); i = [names.index("vph"), names.index("vph_x_logd")]
    g = np.array([1.0, np.log(d) - np.log(1000)])
    b = float(r.params.iloc[i] @ g); se = float(np.sqrt(g @ r.cov_params().iloc[i, i].values @ g))
    return [float(np.exp(-STEP * b)), float(np.exp(-STEP * (b + 1.96 * se))), float(np.exp(-STEP * (b - 1.96 * se)))]


def fe_result(y, X, offset, groups, iters=60):
    """fit_fe's alternation, returning the final GLM result."""
    fe = np.zeros(len(y)); ys = pd.Series(y).groupby(groups).transform("sum").values; beta = None
    for _ in range(iters):
        r = sm.GLM(y, X, family=sm.families.Poisson(), offset=offset + fe).fit(start_params=beta)
        den = pd.Series(np.exp(X.values @ r.params.values + offset)).groupby(groups).transform("sum").values
        new = np.log(np.where(ys > 0, ys, 1e-9) / den)
        done = beta is not None and np.max(np.abs(r.params.values - beta)) < 1e-7
        beta, fe = r.params.values, new
        if done:
            break
    return sm.GLM(y, X, family=sm.families.Poisson(), offset=offset + fe).fit(cov_type="cluster", cov_kwds={"groups": groups})


def main():
    people = D.acs_people()
    tracts, county, metro = D.geography(people)
    Z, est_z = zips(people, tracts, metro)
    XZ = design(Z).drop(columns="const")
    gz = Z["cbsa"].astype("category").cat.codes.values

    # counties
    ci = cars_income("0500000US")
    C = county.copy()
    for k in ("vph", "none", "income", "households", "vehicles"):
        C[k] = C.index.map(lambda g: ci.get(g, {}).get(k, np.nan))
    C["vpp"] = C["vehicles"] / C["pop"]; C["none_neg"] = -C["none"]
    C["state"] = C.index.str[:2]
    C = C[(C["pop"] > 0) & C["vph"].notna() & (C["income"] > 0) & (C["pop"] / C["households"] <= 6)]
    est_c, emp_c = cbp(os.path.join(DATA, "raw", "reach", "cbp", "cbp22co.txt"), lambda r: r["fipstate"] + r["fipscty"])

    # metros
    mi = cars_income("310M700US")
    M = metro[metro["metro"]].copy()
    for k in ("vph", "none", "income", "households", "vehicles"):
        M[k] = M.index.map(lambda g: mi.get(g, {}).get(k, np.nan))
    M["vpp"] = M["vehicles"] / M["pop"]; M["none_neg"] = -M["none"]
    M = M[M["vph"].notna() & (M["income"] > 0)]
    est_m, emp_m = cbp(os.path.join(DATA, "raw", "density", "cbpmsa", "cbp22msa.txt"), lambda r: r["msa"])

    XC = design(C); XM = design(M)
    states = pd.get_dummies(C["state"], prefix="s", drop_first=True, dtype=float)
    XCS = pd.concat([XC, states], axis=1)
    big = C["pop"] >= 50000
    XB = design(C[big])
    nyb = ~C["state"].isin({"36", "34", "09", "25", "44"})      # without NY, NJ, CT, MA, RI: is it the New York area?
    XN = design(C[nyb])

    # what the curve embeds: the vehicles per household of the people at each county PWD band
    edges = D.COUNTY_EDGES
    C["band"] = pd.cut(C["pwd"], edges, labels=False, right=False)
    embed = []
    for i in range(len(edges) - 1):
        b = C[C["band"] == i]
        if len(b):
            w = b["households"]
            embed.append(dict(band_lo=edges[i], counties=int(len(b)), people=float(b["pop"].sum()),
                              vph=float((b["vph"] * w).sum() / w.sum()), none=float((b["none"] * w).sum() / w.sum()),
                              income_median_county=float(b["income"].median()),
                              lowest_vph_county=float(b["vph"].min())))
    hr = mi.get("47260", {}); nf = ci.get("51710", {})

    rows = []
    for label, group, _ in D.KINDS:
        if label == "All establishments":
            continue
        yc = C.index.map(lambda g: est_c[label].get(g, 0.0)).values.astype(float)
        ym = M.index.map(lambda g: est_m[label].get(g, 0.0)).values.astype(float)
        row = dict(kind=label, group=group)
        try:
            row["counties"] = fit(yc, XC, np.log(C["pop"].values))
            row["counties_state_fe"] = fit(yc, XCS, np.log(C["pop"].values), groups=C["state"].astype("category").cat.codes.values)
            row["metros"] = fit(ym, XM, np.log(M["pop"].values))
            row["counties_50k"] = fit(yc[big.values], XB, np.log(C.loc[big, "pop"].values))
            row["counties_without_ny_nj_ct_ma_ri"] = fit(yc[nyb.values], XN, np.log(C.loc[nyb, "pop"].values))
            yz = Z.index.map(lambda g: est_z[label].get(g, 0.0)).values.astype(float)
            if yz.sum() >= 200:
                row["zips_metro_fe"] = fit_fe(yz, XZ, np.log(Z["pop"].values), gz)
        except Exception as e:                                                   # a kind too rare to fit
            row["error"] = str(e)[:200]
        # size: employees per establishment, the same fits on employment over establishments
        ec = C.index.map(lambda g: emp_c[label].get(g, 0.0)).values.astype(float)
        ok = (yc >= 3) & (ec > 0)
        if ok.sum() > 50:
            Xs = XC[ok]; r = sm.WLS(np.log(ec[ok] / yc[ok]), Xs, weights=yc[ok]).fit(cov_type="HC1")
            b = r.params["vph"]; lo, hi = r.conf_int().loc["vph"]
            row["size_ratio_half_fewer"] = [float(np.exp(-STEP * b)), float(np.exp(-STEP * hi)), float(np.exp(-STEP * lo))]
        rows.append(row)

    # does the car effect grow with density?
    XCI = with_interaction(C); XZI = with_interaction(Z).drop(columns="const")
    by_density = {}
    for label in BY_DENSITY:
        yc = C.index.map(lambda g: est_c[label].get(g, 0.0)).values.astype(float)
        rc = sm.GLM(yc, XCI, family=sm.families.Poisson(), offset=np.log(C["pop"].values)).fit(cov_type="HC1")
        yz = Z.index.map(lambda g: est_z[label].get(g, 0.0)).values.astype(float)
        rz = fe_result(yz, XZI, np.log(Z["pop"].values), gz)
        by_density[label] = dict(counties={str(d): rr_at(rc, d) for d in (500, 2000, 8000, 25000)},
                                 zips_metro_fe={str(d): rr_at(rz, d) for d in (500, 2000, 8000)})

    # What it would do to the model. The curve at each county PWD band holds that band's vehicles per household
    # (what_the_curve_embeds). Shift it to a lower level with each kind's most cautious beta: the five fits' estimate
    # nearest no effect when all five point the same way, and no shift when they disagree. Never raised: a band
    # already below the target keeps its curve.
    import density_viability as DV
    MV = json.load(open(os.path.join(DATA, "output", "density_measure.json")))["county_curves"]
    V0 = json.load(open(os.path.join(DATA, "output", "density_viability.json")))
    r_cal = V0["calibration"]["r"]
    xs = np.array([b["pwd"] for b in MV["bands"]])
    vbar = np.array([e["vph"] for e in embed])
    vb = lambda pwd: np.interp(np.log(np.clip(pwd, xs[0], xs[-1])), np.log(xs), vbar)
    grid = np.geomspace(50, 60000, 600)
    TARGETS = {"as_philadelphia_sf_boston": float(embed[-2]["vph"]), "as_new_york": float(embed[-1]["vph"])}
    for row in rows:
        fits = [row[f] for f in ("counties", "counties_state_fe", "metros", "counties_50k", "zips_metro_fe") if f in row]
        bs = [f["beta"] for f in fits]
        same = len(bs) == 5 and (all(b > 0 for b in bs) or all(b < 0 for b in bs))
        strict = same and all((f["rr_ci"][0] > 1) or (f["rr_ci"][1] < 1) for f in fits)
        row["beta_cautious"] = float(min(bs, key=abs)) if same else 0.0
        row["beta_counties"] = float(row["counties"]["beta"]) if "counties" in row else 0.0
        row["all_fits_agree"] = bool(same); row["all_fits_exclude_no_effect"] = bool(strict)
        k = next((x for x in MV["kinds"] if x["kind"] == row["kind"]), None)
        if k is None:
            continue
        f0 = DV.curve(xs, np.array(k["per_100k"]))
        th = {}
        # going from the band's vbar down to vt multiplies the rate by exp(-beta * (vbar - vt))
        runs = [("as_now", None, 0.0)] + [(n, vt, row["beta_cautious"]) for n, vt in TARGETS.items()] \
            + [(n + "_counties_fit", vt, row["beta_counties"]) for n, vt in TARGETS.items()]
        for name, vt, beta in runs:
            if vt is None:
                f = f0
            else:
                f = lambda pwd, vt=vt, beta=beta: f0(pwd) * np.exp(-beta * np.maximum(vb(pwd) - vt, 0.0))
            E = f(grid / r_cal) / 1e5 * grid * DV.DISC_KM2
            hit = np.where(E >= 1)[0]
            th[name] = float(grid[hit[0]] * DV.DISC_KM2) if len(hit) else None
        row["threshold_walk_people"] = th
    # a viability file with the thresholds moved, for infill_norfolk.py's VIAB= sensitivity runs
    for name in list(TARGETS) + [n + "_counties_fit" for n in TARGETS]:
        V1 = json.loads(json.dumps(V0))
        th = {r["kind"]: r.get("threshold_walk_people", {}).get(name) for r in rows}
        for k in V1["kinds"]:
            if th.get(k["kind"]):
                k["threshold_walk_people"] = th[k["kind"]]
        V1["note"] = f"density_cars.py: thresholds with fewer cars, {name}"
        json.dump(V1, open(os.path.join(DATA, "output", f"density_viability_cars_{name}.json"), "w"))

    R = dict(rules=dict(step_vehicles_per_household=STEP, car_measure=CAR, targets_vehicles_per_household=TARGETS,
                        fit="Poisson: est ~ offset(log people) + cubic(log PWD) + vehicles/household + log median income",
                        size="WLS of log(employees per establishment) on the same, weighted by establishments, counties with 3+"),
             units=dict(counties=int(len(C)), metros=int(len(M)), counties_50k=int(big.sum()), zips_in_metros=int(len(Z)),
                        metros_with_zips=int(Z["cbsa"].nunique())),
             correlation_logpwd_vph=dict(counties=float(np.corrcoef(np.log(C["pwd"]), C["vph"])[0, 1]),
                                         metros=float(np.corrcoef(np.log(M["pwd"]), M["vph"])[0, 1])),
             what_the_curve_embeds=embed,
             hampton_roads=dict(vph=hr.get("vph"), none=hr.get("none"), income=hr.get("income")),
             norfolk=dict(vph=nf.get("vph"), none=nf.get("none"), income=nf.get("income")),
             lowest_vph=dict(counties=C.sort_values("vph").head(8)[["vph", "pwd", "pop", "income"]].reset_index().to_dict("records"),
                             metros=M.sort_values("vph").head(5)[["title", "vph", "pwd", "pop", "income"]].reset_index().to_dict("records")),
             by_density=by_density, kinds=rows)
    json.dump(R, open(OUT, "w"), indent=1, default=float)

    print(f"counties {len(C)}, metros {len(M)}; corr(log PWD, vehicles/hh): counties {R['correlation_logpwd_vph']['counties']:.2f},"
          f" metros {R['correlation_logpwd_vph']['metros']:.2f}")
    print("Hampton Roads", {k: round(v, 3) for k, v in R["hampton_roads"].items() if v}, "Norfolk",
          {k: round(v, 3) for k, v in R["norfolk"].items() if v})
    for e in embed:
        print(f"  band from {e['band_lo']:>6}: {e['counties']:5} counties, vph {e['vph']:.2f}, none {e['none']:.1%},"
              f" lowest county vph {e['lowest_vph_county']:.2f}")
    print(f"ZIPs in metros: {len(Z)} in {Z['cbsa'].nunique()} metros")
    for k, v in by_density.items():
        print(f"{k:24} counties " + "  ".join(f"{d}: {x[0]:.2f}" for d, x in v["counties"].items())
              + " | ZIPs " + "  ".join(f"{d}: {x[0]:.2f}" for d, x in v["zips_metro_fe"].items()))
    print(f"\n{'kind':42}{'counties':>18}{'state FE':>18}{'metros':>18}{'50k+':>18}{'ZIPs, metro FE':>18}{'size':>8}")
    for r in rows:
        if "error" in r:
            print(f"{r['kind']:42} {r['error'][:60]}"); continue
        cell = lambda f: f"{f['rr_half_fewer']:5.2f} [{f['rr_ci'][0]:.2f},{f['rr_ci'][1]:.2f}]"
        s = r.get("size_ratio_half_fewer")
        print(f"{r['kind']:42}{cell(r['counties']):>18}{cell(r['counties_state_fe']):>18}{cell(r['metros']):>18}"
              f"{cell(r['counties_50k']):>18}{(cell(r['zips_metro_fe']) if 'zips_metro_fe' in r else '-'):>18}"
              f"{(s[0] if s else float('nan')):8.2f}"
              f"  {'*' if r['all_fits_exclude_no_effect'] else ('+' if r['all_fits_agree'] else ' ')}"
              f"  {r.get('threshold_walk_people', {})}")


if __name__ == "__main__":
    main()
