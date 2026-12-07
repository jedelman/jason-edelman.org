"""Work as a public good, and the commute against the errand.

Jason (12-07): "The transit question - separating work and errands - let's do that as well. And in Hampton Roads, work
is a public good. The shipyards, bases, universities, and ports produce most of the economic activity here, and none of
those run without public funding. Let's hit it with that lens, and see where it moves."

  A. How public the region's work is (BEA): government's share of jobs (CAEMP25N, 2022) for every metro with 900,000
     jobs or more, split into military, federal civilian and state and local; and government's and manufacturing's
     share of GDP (CAGDP2, 2024) for Hampton Roads' cities and counties summed.
  B. Where it is (public_work.py): 2024 LODES jobs by block, public (government) or private, and on a base, a
     shipyard, a state terminal, a campus or NASA Langley. LODES misses most federal civilians here (8,134 against
     BEA's 59,722 in 2022), and all uniformed military, so the bases are measured as places, by travel time, not by
     their LODES jobs.
  C. Work against errands, and shorter trips against faster transit, across the six HRT cities' block groups (ACS
     2019-2023 B25044 households and vehicles), WLS by households, clustered by tract, with log income, renting and
     log homes per acre held fixed. Each measure's coefficient times its interquartile range:
       - work by bus: jobs within 45 minutes (the router's matrix, data/raw/transit_run/, HRT's GTFS, 2024 LODES).
       - errands by bus: shop jobs (retail, LODES CNS07) within 30 minutes.
       - errands on foot: shop jobs within 800 m of the block group's population centre, straight line.
       - shorter trips: jobs within 8 km, straight line, whatever the service; and the median straight-line distance
         from the block group's own workers' homes to their jobs (LODES 2024 origin-destination).
       - faster transit: of the jobs within 8 km, the share the bus reaches within 45 minutes.
     Then work and errands together, and proximity and service together.
  D. Who can reach the public work: minutes by bus from each block group to each anchor (the quickest block group the
     anchor's footprint touches), and the share of households within 45 and 60 minutes, by 1940 HOLC kind
     (redlining.json) and by the block group's Black share.
  E. Who works there: the home block groups of the workers at each kind of anchor (LODES origin-destination), by 1940
     HOLC kind and Black share, against all workers.
  F. Which trips make the miles: Norfolk's metro households in the 2017 NHTS, miles driven a year by trip purpose.

Limits: cross-sections; the router's travel times are today's schedule (winter 2026-27) against ACS 2019-2023 cars;
straight-line distances count jobs only in the six cities; a block group's coordinate is its 2020 population centre, so
a base's minutes are to the nearest block group it touches, not to its gate.

Reads data/raw/ (fetch_public_work.py), data/output/redlining.json, the router matrix; writes
data/output/public_work.json.

    python3 data/scripts/analyze_public_work.py
"""
import gzip
import csv
import json
import math
import os
from collections import defaultdict

import numpy as np
import pandas as pd
import shapefile
import statsmodels.api as sm
from shapely.geometry import shape
from shapely.strtree import STRtree

import public_work as pw
from analyze_redlining import acs_bg, block_groups

HERE = os.path.dirname(__file__)
RAW = os.path.join(HERE, "../raw")
OUT = os.path.join(HERE, "../output")
NOR = "47260"
Z90 = 1.645
HR_GDP = ["51550", "51650", "51700", "51710", "51740", "51800", "51810", "51931", "51958", "51093", "51073", "51115",
          "37053", "37073"]
ANCHORS = ["Naval Station Norfolk", "Norfolk Naval Shipyard", "Newport News Shipbuilding",
           "Norfolk International Terminals", "Virginia International Gateway", "Portsmouth Marine Terminal",
           "Newport News Marine Terminal", "Old Dominion University", "Norfolk State University",
           "Christopher Newport University", "Hampton University", "Langley Research Center",
           "Joint Base Langley-Eustis", "Naval Air Station Oceana", "Joint Expeditionary Base Little Creek-Fort Story",
           "Naval Medical Center Portsmouth", "Eastern Virginia Medical School",
           "Tidewater Community College - Norfolk Campus"]
TIGER_MIL = {"Naval Station Norfolk": ["Naval Station Norfolk"], "Norfolk Naval Shipyard": ["Norfolk Naval Shipyard"],
             "Joint Base Langley-Eustis": ["Langley AFB"], "Naval Air Station Oceana": ["Naval Air Station Oceana"],
             "Joint Expeditionary Base Little Creek-Fort Story": ["Naval Amphibious Base Little Creek"],
             "Naval Medical Center Portsmouth": ["Naval Medical Center Portsmouth"]}


def dist_km(lat1, lon1, lat2, lon2):
    return math.hypot((lat1 - lat2) * 111.195, (lon1 - lon2) * 111.195 * math.cos(math.radians((lat1 + lat2) / 2)))


# ---------------------------------------------------------------- A. BEA
def bea():
    M = pd.read_csv(os.path.join(RAW, "bea", "CAEMP25N_MSA_2001_2022.csv"), encoding="latin1", dtype=str)
    M["GeoFIPS"] = M.GeoFIPS.str.strip().str.strip('"')
    M = M[M.LineCode.isin(["10", "500", "2000", "2001", "2002", "2010"])]
    M["v"] = pd.to_numeric(M["2022"], errors="coerce")
    W = M.pivot_table(index=["GeoFIPS", "GeoName"], columns="LineCode", values="v").reset_index()
    W = W[W["10"] >= 900000].copy()
    for k, n in (("2000", "government"), ("2002", "military"), ("2001", "federal_civilian"),
                 ("2010", "state_local"), ("500", "manufacturing")):
        W[n] = W[k] / W["10"]
    W["federal"] = W.military + W.federal_civilian
    nor = W[W.GeoFIPS == NOR].iloc[0]
    ranks = {c: dict(value=round(float(nor[c]), 4), rank_from_highest=int(W[c].rank(ascending=False, method="min")[
        nor.name]), of=int(W[c].notna().sum()), median=round(float(W[c].median()), 4))
             for c in ("government", "federal", "military", "federal_civilian", "state_local", "manufacturing")}
    jobs = {k: int(nor[c]) for k, c in (("total", "10"), ("government", "2000"), ("military", "2002"),
                                         ("federal_civilian", "2001"), ("state_local", "2010"),
                                         ("manufacturing", "500"))}
    top = W.sort_values("government", ascending=False).head(10)
    G = pd.read_csv(os.path.join(RAW, "bea", "CAGDP2__ALL_AREAS_2001_2025.csv"), encoding="latin1", dtype=str)
    G["GeoFIPS"] = G.GeoFIPS.str.strip().str.strip('"')
    g = G[G.GeoFIPS.isin(HR_GDP) & G.LineCode.isin(["1", "12", "36", "83"])].copy()
    g["v"] = pd.to_numeric(g["2024"], errors="coerce")       # (D) = suppressed, left out
    P = g.pivot_table(index=["GeoFIPS", "GeoName"], columns="LineCode", values="v",
                      aggfunc=lambda s: s.sum(min_count=1)).reset_index()
    tot = P[["1", "12", "36", "83"]].sum()                     # suppressed cells skipped: those shares are floors
    gdp = dict(year=2024, total_thousands=int(tot["1"]), government=round(float(tot["83"] / tot["1"]), 4),
               manufacturing=round(float(tot["12"] / tot["1"]), 4),
               transportation=round(float(tot["36"] / tot["1"]), 4),
               manufacturing_suppressed=[r.GeoName for _, r in P.iterrows() if pd.isna(r["12"])],
               places=[dict(fips=r.GeoFIPS, name=r.GeoName, gdp_thousands=int(r["1"]),
                            government=round(float(r["83"] / r["1"]), 4),
                            manufacturing=None if pd.isna(r["12"]) else round(float(r["12"] / r["1"]), 4))
                       for _, r in P.sort_values("1", ascending=False).iterrows()])
    metros = [dict(name=r.GeoName.replace(" (Metropolitan Statistical Area)", ""), fips=r.GeoFIPS,
                   **{c: None if pd.isna(r[c]) else round(float(r[c]), 4)
                      for c in ("government", "federal", "military", "federal_civilian", "state_local",
                                "manufacturing")}) for _, r in W.iterrows()]
    return dict(jobs_2022=jobs, ranks_2022=ranks, metros=metros, metros_with_most_government=[
        dict(name=r.GeoName.replace(" (Metropolitan Statistical Area)", ""), government=round(float(r.government), 4),
             federal=round(float(r.federal), 4)) for _, r in top.iterrows()], gdp=gdp)


# ---------------------------------------------------------------- B, C, D shared data
def router():
    m = json.load(open(os.path.join(RAW, "transit_run", "tt_matrix.json")))
    a = {x["id"]: x for x in json.load(open(os.path.join(RAW, "transit_run", "access_bg_rerun.json")))["bg"]}
    ids = m["ids"]
    T = np.array([m["tt"][i] for i in ids], dtype=float)      # origin x destination minutes
    return ids, T, a


def od_commutes(B_blocks):
    """For each home block group in the metro: workers, median straight-line distance to work; and workers by home
    block group for each anchor category."""
    loc = {b["block"]: (b["lat"], b["lon"]) for b in B_blocks}
    anc = {b["block"]: b["anchor"] for b in B_blocks if b["anchor"]}
    import gzip as gz
    xy = {}
    with gz.open(os.path.join(RAW, "lodes17", "va_xwalk.csv.gz"), "rt") as f:
        for r in csv.DictReader(f):
            if r["cty"] in pw.METRO:
                xy[r["tabblk2020"]] = (float(r["blklatdd"]), float(r["blklondd"]))
    dists = defaultdict(list)
    by_anchor = defaultdict(lambda: defaultdict(int))
    all_home = defaultdict(int)
    for fn in ("va_od_main_JT00_2024.csv.gz", "va_od_aux_JT00_2024.csv.gz"):
        with gz.open(os.path.join(RAW, "lodes24", fn), "rt") as f:
            for r in csv.DictReader(f):
                h, w, n = r["h_geocode"], r["w_geocode"], int(r["S000"])
                if h not in xy:
                    continue
                hb = h[:12]
                all_home[hb] += n
                if w in xy:
                    d = dist_km(*xy[h], *xy[w])
                    dists[hb].append((d, n))
                if w in anc:
                    by_anchor[anc[w]][hb] += n
    med = {}
    for hb, L in dists.items():
        L.sort()
        tot = sum(n for _, n in L)
        c = 0
        for d, n in L:
            c += n
            if c >= tot / 2:
                med[hb] = d
                break
    return pd.Series(med, name="commute_km"), {k: dict(v) for k, v in by_anchor.items()}, dict(all_home)


PURPOSES = {"work": [3, 4, 5], "shopping and errands": [11, 12, 14], "meals out": [13], "school and care": [8, 9, 10],
            "dropping off or picking up": [6], "social and recreation": [15, 16, 17, 19], "health care": [18]}


def nhts_purpose():
    """Miles a household drives a year (trips a household member drove, VMT_MILE), by the trip's non-home end."""
    nd = os.path.join(RAW, "nhts17")
    T = pd.read_csv(os.path.join(nd, "trippub.csv"), usecols=["VMT_MILE", "WHYTO", "WHYFROM", "WTTRDFIN", "HH_CBSA"],
                    dtype={"HH_CBSA": str})
    H = pd.read_csv(os.path.join(nd, "hhpub.csv"), usecols=["WTHHFIN", "HH_CBSA"], dtype={"HH_CBSA": str})
    end = np.where(T.WHYTO.isin([1, 2]), T.WHYFROM, T.WHYTO)
    T["purpose"] = "other"
    for k, v in PURPOSES.items():
        T.loc[np.isin(end, v), "purpose"] = k
    T["vmt"] = T.VMT_MILE.clip(lower=0) * T.WTTRDFIN
    per = T.groupby(["HH_CBSA", "purpose"]).vmt.sum().unstack(fill_value=0).div(H.groupby("HH_CBSA").WTHHFIN.sum(),
                                                                              axis=0).dropna()
    per = per[(per.sum(axis=1) > 0) & (per.index != "XXXXX")]        # XXXXX: households outside the 52 metros
    share = per.div(per.sum(axis=1), axis=0)
    return dict(norfolk_miles={k: round(float(v)) for k, v in per.loc[NOR].items()},
                norfolk_total=round(float(per.loc[NOR].sum())),
                norfolk_share={k: round(float(v), 3) for k, v in share.loc[NOR].items()},
                median_share={k: round(float(v), 3) for k, v in share.median().items()},
                median_total=round(float(per.sum(axis=1).median())), metros=int(len(per)),
                norfolk_households=int((H.HH_CBSA == NOR).sum()))


def wls(D, y, X, w="households"):
    z = D[[y, w, "tract"] + X].dropna()
    f = sm.WLS(z[y], sm.add_constant(z[X]), weights=z[w]).fit(cov_type="cluster",
                                                                  cov_kwds={"groups": pd.factorize(z.tract)[0]})
    return f, z


CONTROLS = ["linc", "renters", "ldens"]
MEASURES = {"lj45": "jobs within 45 min by bus (work)", "lshop30": "shop jobs within 30 min by bus (errands)",
            "lshop800": "shop jobs within 800 m on foot (errands)", "lprox8": "jobs within 8 km, straight line",
            "commute_km": "median distance from home to work, own workers (km)",
            "service": "share of jobs within 8 km the bus reaches in 45 min",
            "lpw45": "public work within 45 min by bus"}
SPECS = [["lj45"], ["lshop30"], ["lshop800"], ["lprox8"], ["commute_km"], ["service"], ["lpw45"],
         ["lj45", "lshop30"], ["lj45", "lshop800"], ["lprox8", "service"], ["commute_km", "service"],
         ["lj45", "lpw45"]]


def part_c(D):
    out = {"specs": [], "iqr": {}, "quartiles": {}}
    for k in MEASURES:
        q = D[k].quantile([0.25, 0.75])
        out["iqr"][k] = round(float(q[0.75] - q[0.25]), 4)
        raw = k[1:] if k.startswith("l") and k[1:] in D else k            # the measure in its own units
        r = D[raw].quantile([0.25, 0.75])
        out["quartiles"][k] = [round(float(r[0.25]), 3), round(float(r[0.75]), 3)]
    for X in SPECS:
        row = {"measures": X, "fits": {}}
        for y in ("carless", "cars_per_hh"):
            f, z = wls(D, y, X + CONTROLS)
            row["fits"][y] = {k: dict(per_iqr=round(float(f.params[k]) * out["iqr"][k], 4),
                                      ci90=[round(float(f.params[k] - Z90 * f.bse[k]) * out["iqr"][k], 4),
                                            round(float(f.params[k] + Z90 * f.bse[k]) * out["iqr"][k], 4)],
                                      p=round(float(f.pvalues[k]), 3)) for k in X}
            row["fits"][y]["n"] = int(len(z))
            row["fits"][y]["r2"] = round(float(f.rsquared), 3)
        out["specs"].append(row)
    corr = D[list(MEASURES)].corr().round(2)
    out["corr"] = corr.to_dict()
    return out


def anchor_bgs(G):
    """Block groups each anchor's footprint touches."""
    polys = {n: [] for n in ANCHORS}
    for cat, name, g in pw.osm_polygons():
        if name in polys:
            polys[name].append(g)
    r = shapefile.Reader(os.path.join(RAW, "tiger_mil", "tl_2023_us_mil.shp"))
    for sr in r.iterShapeRecords():
        nm = sr.record.as_dict()["FULLNAME"]
        for a, names in TIGER_MIL.items():
            if nm in names:
                polys[a].append(shape(sr.shape.__geo_interface__))
    ids = list(G)
    tree = STRtree([G[i]["geom"] for i in ids])
    out = {}
    for a, gs in polys.items():
        s = set()
        for g in gs:
            for j in tree.query(g):
                if G[ids[j]]["geom"].intersection(g).area > 1e-7:
                    s.add(ids[j])
        out[a] = sorted(s)
    return out


def main():
    A = bea()
    Bk = pw.classify(pw.blocks())
    W = pw.bg_weights(Bk)
    ids, T, a = router()
    idx = {k: i for i, k in enumerate(ids)}
    lat = np.array([a[i]["lat"] for i in ids])
    lon = np.array([a[i]["lon"] for i in ids])
    vec = {k: np.array([W[k].get(i, 0) for i in ids], dtype=float) for k in W}
    # straight-line distance between block groups
    DX = np.hypot((lat[:, None] - lat[None, :]) * 111.195,
                  (lon[:, None] - lon[None, :]) * 111.195 * np.cos(np.radians(lat[:, None])))
    R = pd.DataFrame(index=ids)
    R["j45"] = (T <= 45) @ vec["all"]
    R["shop30"] = (T <= 30) @ vec["shop"]
    R["pw45"] = (T <= 45) @ vec["public_work"]
    R["shop800"] = (DX <= 0.8) @ vec["shop"]
    R["prox8"] = (DX <= 8) @ vec["all"]
    R["service"] = ((T <= 45) & (DX <= 8)) @ vec["all"] / R.prox8.replace(0, np.nan)
    commute, by_anchor, all_home = od_commutes(Bk)
    G = block_groups()
    acs = acs_bg()
    D = R.join(acs, how="left").join(commute, how="left")
    D["homes_acre"] = D.homes / (pd.Series({k: v["aland"] for k, v in G.items()}) / 4046.86)
    D = D[(D.households >= 100) & (D.homes_acre > 0)].copy()
    D["tract"] = D.index.str[:11]
    D["linc"] = np.log(D.income)
    D["ldens"] = np.log(D.homes_acre)
    for k in ("j45", "shop30", "shop800", "prox8", "pw45"):
        D[f"l{k}"] = np.log1p(D[k])
    C = part_c(D)

    # D. minutes to each anchor
    AB = anchor_bgs(G)
    red = json.load(open(os.path.join(OUT, "redlining.json")))["block_groups"]
    D["holc"] = [red.get(i, {}).get("grade") if i in red else None for i in D.index]
    D["d_kind"] = [red.get(i, {}).get("d_kind") if i in red else None for i in D.index]
    D["kind"] = np.where(D.d_kind.notna(), D.d_kind, np.where(D.holc.isin(["A", "B"]), "A or B (1940)",
                         np.where(D.holc == "C", "C (1940)", np.where(D.holc == "after 1940", "outside the 1940 map",
                                                                     "other"))))
    D["race"] = np.where(D.black >= 0.5, "majority Black", np.where(D.black <= 0.2, "under 20% Black", "20-50% Black"))
    mins = {}
    for an, bgs in AB.items():
        cols = [idx[b] for b in bgs if b in idx]
        if not cols:
            continue
        mins[an] = pd.Series(T[:, cols].min(axis=1), index=ids)
    reach = {}
    for an, s in mins.items():
        D[f"min_{an}"] = s
        r = {}
        for by in ("kind", "race"):
            r[by] = {}
            for k, d in D.groupby(by):
                hh = d.households.sum()
                r[by][k] = dict(households=int(hh), within45=round(float(d.households[d[f"min_{an}"] <= 45].sum() / hh), 3),
                                within60=round(float(d.households[d[f"min_{an}"] <= 60].sum() / hh), 3),
                                median_min=round(float(np.median(np.repeat(d[f"min_{an}"].clip(upper=99).values,
                                                                           d.households.astype(int).values))), 1))
        hh = D.households.sum()
        r["all"] = dict(within45=round(float(D.households[D[f"min_{an}"] <= 45].sum() / hh), 3),
                        within60=round(float(D.households[D[f"min_{an}"] <= 60].sum() / hh), 3))
        reach[an] = r

    # E. who works at the anchors
    kind = D.kind.to_dict()
    race = D.race.to_dict()
    tot = {}
    for by, M in (("kind", kind), ("race", race)):
        tot[by] = defaultdict(int)
        for hb, n in all_home.items():
            if hb in M:
                tot[by][M[hb]] += n
    workers = {}
    for cat, homes in by_anchor.items():
        w = {}
        for by, M in (("kind", kind), ("race", race)):
            c = defaultdict(int)
            for hb, n in homes.items():
                if hb in M:
                    c[M[hb]] += n
            s, S = sum(c.values()), sum(tot[by].values())
            w[by] = {k: dict(workers=int(c[k]), share=round(c[k] / s, 3) if s else None,
                             all_workers_share=round(tot[by][k] / S, 3)) for k in tot[by]}
        w["workers_matched"] = int(sum(homes.values()))
        workers[cat] = w

    out = dict(bea=A, jobs_2024=dict(
        metro=int(sum(b["jobs"] for b in Bk)), public=int(sum(b["public"] for b in Bk)),
        federal=int(sum(b["federal"] for b in Bk)), public_work=int(sum(pw.public_work(b) for b in Bk)),
        by_anchor={c: int(sum(b["jobs"] for b in Bk if b["anchor"] == c)) for c in pw.LABEL},
        named={n: int(sum(b["jobs"] for b in Bk if b["anchor_name"] == n)) for n in sorted(
            {b["anchor_name"] for b in Bk if b["anchor_name"]})}),
        work_vs_errands=C, measures=MEASURES, reach=reach, workers=workers, miles_by_purpose=nhts_purpose(),
        anchor_block_groups={k: len(v) for k, v in AB.items()},
        sample=dict(block_groups=int(len(D)), households=int(D.households.sum())))
    with open(os.path.join(OUT, "public_work.json"), "w") as f:
        json.dump(out, f, indent=1)
    print(json.dumps(A["ranks_2022"]), json.dumps({k: v for k, v in A["gdp"].items() if k != "places"}))
    print(json.dumps(out["jobs_2024"]["by_anchor"]))
    for s in C["specs"]:
        print(s["measures"], {y: {k: (v["per_iqr"], v["p"]) for k, v in f.items() if isinstance(v, dict)}
                              for y, f in s["fits"].items()})
    print(pd.DataFrame(C["corr"]).to_string())
    for an in ("Naval Station Norfolk", "Norfolk Naval Shipyard", "Newport News Shipbuilding",
               "Norfolk International Terminals", "Old Dominion University"):
        if an in reach:
            print(an, reach[an]["all"], {k: (v["within45"], v["within60"], v["median_min"]) for k, v in
                                         reach[an]["kind"].items()})
    for cat, w in workers.items():
        print(cat, w["workers_matched"], {k: (v["share"], v["all_workers_share"]) for k, v in w["race"].items()},
              {k: (v["share"], v["all_workers_share"]) for k, v in w["kind"].items()})


if __name__ == "__main__":
    main()
