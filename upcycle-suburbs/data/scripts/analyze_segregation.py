"""Segregation: how segregated is Norfolk's metro against the other large metros, and does segregation go with how a metro walks
and drives?

Jason (12-07): "do you know about Segregation by Design and Arbitrary Lines? I'm wondering how much segregation has an
impact, and how it compares to other metros". Trounstine (2018) argues that city governments used land use control to
produce segregation; Gray (2022) that zoning pushed American cities toward growth that is segregated and sprawling.
This measures it and tests it against what the climate and car pages measured.

  1. Segregation per metro (2013 CBSA counties, as the travel survey drew them), from ACS 2019-2023 tracts:
       - Black-white dissimilarity (B03002, non-Hispanic Black and non-Hispanic white): the share of either group that
         would have to move tracts for every tract to match the metro's mix.
       - Theil's H across five groups (non-Hispanic white, Black, Asian; Hispanic; everyone else): how much less
         diverse the average tract is than the metro, 0 (every tract like the metro) to 1 (no tract mixed).
       - Poor-rich dissimilarity (B19001): households under $35,000 against households at $100,000 or more.
       - H split into the part between counties and the part within them. Tracts nest in counties. In Virginia most
         county-equivalents are independent cities, so in Hampton Roads the between part is segregation across city
         lines. Elsewhere a county holds many municipalities, so its between part understates segregation across
         municipal lines: the split compares fairly only where counties are cities.
  2. Norfolk's rank on each, and the share of its metro's residents who are Black, which a segregation index is not.
  3. Across the metros, each travel measure (metros.json: walk share of shop visits, walked and driven visits a
     household, miles driven; norfolk_cars.json: vehicles a household, households with none) on each index, alone,
     then with the shop-access share and density, then adding median income and the Black share, then adding whether
     the metro's first-named state is in the Census Northeast or Midwest. Robust (HC1) errors; the slope per standard
     deviation of the index. Then the line fit without Norfolk, with and without the index, to see whether
     segregation moves Norfolk's prediction.
  4. Hampton Roads city by city: each city's and county's Black and white shares, its shares of households under
     $35,000 and at $100,000 or more, Black-white dissimilarity inside each city with 15 tracts or more, and the
     metro's dissimilarity if every tract matched its own city's mix (cities as the units).

51 metros, not 52: Connecticut replaced its counties with planning regions, and its 2019-2023 tracts carry the new
codes (09110 to 09190), which don't match the 2013 metro's counties, so Hartford is left out.

Limits: an index measured in 2019-2023 against travel in 2017. An index depends on the size of its
units (tracts here) and on where the metro's edge falls. Segregation goes with age, region and density, so a slope
across metros is an association, not an effect. Trounstine's own measures are hers; these are the standard ones.

Reads data/raw/acs/ (fetch_metros.py, which also fetches B03002 and B19001), data/output/metros.json and
data/output/norfolk_cars.json; writes data/output/segregation.json. About 10 s.

    python3 data/scripts/analyze_segregation.py
"""
import json
import os

import numpy as np
import pandas as pd
import statsmodels.api as sm

import analyze_metros as am
from analyze_norfolk_walk import acs_tracts

HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, "../output")
NOR = "47260"
Z90 = 1.645
RACE = {"white": "B03002_E003", "black": "B03002_E004", "asian": "B03002_E006", "hispanic": "B03002_E012"}
POOR = [f"B19001_E{i:03d}" for i in range(2, 8)]       # under $35,000
RICH = [f"B19001_E{i:03d}" for i in range(14, 18)]     # $100,000 or more
OUTCOMES = {"walk_share": "share of shop visits walked", "walked": "walked shop visits a household, a year",
            "driven": "driven shop visits a household, a year", "miles": "miles driven a household, a year",
            "veh_hh": "vehicles a household", "carless": "households with no vehicle"}
# Census regions: Northeast and Midwest. A metro takes the region of the first state in its name.
NE_MW = {"CT", "ME", "MA", "NH", "RI", "VT", "NJ", "NY", "PA",
         "IL", "IN", "IA", "KS", "MI", "MN", "MO", "NE", "ND", "OH", "SD", "WI"}
HR_NAMES = {"51810": "Virginia Beach", "51550": "Chesapeake", "51710": "Norfolk", "51700": "Newport News",
            "51650": "Hampton", "51740": "Portsmouth", "51800": "Suffolk", "51095": "James City County",
            "51199": "York County", "51093": "Isle of Wight County", "51073": "Gloucester County",
            "37053": "Currituck County, NC", "51830": "Williamsburg", "51735": "Poquoson", "37073": "Gates County, NC",
            "51115": "Mathews County"}
INDICES = {"d_bw": "Black-white dissimilarity", "h_race": "Theil's H, five groups",
           "d_inc": "poor-rich dissimilarity (households under $35k against $100k+)"}


def entropy(p):
    p = np.asarray(p, dtype=float)
    p = p[p > 0]
    return float(-(p * np.log(p)).sum())


def theil_h(G, unit=None):
    """G: tracts x groups counts. Returns H, and if unit (a label per tract) is given, its between-unit part."""
    t = G.sum(axis=1)
    G, t = G[t > 0], t[t > 0]
    T = t.sum()
    E = entropy(G.sum(axis=0) / T)
    Ei = np.array([entropy(r / s) for r, s in zip(G.to_numpy(), t.to_numpy())])
    H = float((t * (E - Ei)).sum() / (T * E))
    if unit is None:
        return H, None
    u = unit[t.index]
    U = G.groupby(u).sum()
    tu = U.sum(axis=1)
    Eu = np.array([entropy(r / s) for r, s in zip(U.to_numpy(), tu.to_numpy())])
    between = float((tu * (E - Eu)).sum() / (T * E))
    return H, between


def dissimilarity(a, b):
    return float(0.5 * np.abs(a / a.sum() - b / b.sum()).sum())


def metro_indices(M):
    D = am.metro_names()
    cols = {"b03002": ["B03002_E001"] + list(RACE.values()), "b19001": ["B19001_E001"] + POOR + RICH}
    T = acs_tracts(cols)
    T["cty"] = T.index.str[:5]
    T["cbsa"] = T.cty.map(dict(zip(D.cty, D["CBSA Code"])))
    T = T[T.cbsa.isin(M.index) & (T.B03002_E001 > 0)].copy()
    T["other"] = T.B03002_E001 - T[list(RACE.values())].sum(axis=1)
    rows = {}
    for cb, d in T.groupby("cbsa"):
        G = d[list(RACE.values()) + ["other"]].clip(lower=0)
        H, between = theil_h(G, d.cty)
        inc = d[["B19001_E001"] + POOR + RICH].fillna(0)
        poor, rich = inc[POOR].sum(axis=1), inc[RICH].sum(axis=1)
        mid = inc.B19001_E001 - poor - rich
        Hi, _ = theil_h(pd.DataFrame({"poor": poor, "mid": mid.clip(lower=0), "rich": rich}))
        pop = d.B03002_E001.sum()
        rows[cb] = dict(tracts=int(len(d)), counties=int(d.cty.nunique()), population=int(pop),
                        black_share=round(float(d.B03002_E004.sum() / pop), 4),
                        white_share=round(float(d.B03002_E003.sum() / pop), 4),
                        d_bw=round(dissimilarity(d.B03002_E004, d.B03002_E003), 4),
                        h_race=round(H, 4), h_race_between_counties=round(between, 4),
                        between_share=round(between / H, 3) if H > 0 else None,
                        black_isolation=round(float((d.B03002_E004 / d.B03002_E004.sum()
                                                     * d.B03002_E004 / d.B03002_E001).sum()), 4),
                        d_inc=round(dissimilarity(poor, rich), 4), h_inc=round(Hi, 4))
    return pd.DataFrame(rows).T.apply(pd.to_numeric)


def rank(s, key=NOR):
    s = s.dropna()
    return dict(value=round(float(s[key]), 4), rank_from_lowest=int(s.rank(method="min")[key]), of=int(len(s)),
                median=round(float(s.median()), 4))


def slopes(R):
    out = {}
    for y in OUTCOMES:
        out[y] = {}
        for x in INDICES:
            z = R[[y, x, "near", "ldens", "linc", "black_share", "nemw"]].dropna()
            sd = float(z[x].std())
            out[y][x] = {}
            for name, ctl in (("alone", []), ("with shops and density", ["near", "ldens"]),
                              ("and income and Black share", ["near", "ldens", "linc", "black_share"]),
                              ("and the Northeast and Midwest", ["near", "ldens", "linc", "black_share", "nemw"])):
                f = sm.OLS(z[y], sm.add_constant(z[[x] + ctl])).fit(cov_type="HC1")
                b, se = float(f.params[x]) * sd, float(f.bse[x]) * sd
                out[y][x][name] = dict(per_sd=round(b, 4), ci90=[round(b - Z90 * se, 4), round(b + Z90 * se, 4)],
                                       p=round(float(f.pvalues[x]), 3), r2=round(float(f.rsquared), 3),
                                       metros=int(len(z)))
            # Norfolk's prediction from the other metros, with and without the index
            tr = z.drop(NOR)
            p = {}
            for name, X in (("shops and density", ["near", "ldens"]), ("adding the index", ["near", "ldens", x])):
                g = sm.OLS(tr[y], sm.add_constant(tr[X])).fit()
                p[name] = round(float(g.params["const"] + (g.params[X] * z.loc[NOR, X]).sum()), 4)
            out[y][x]["norfolk_predicted"] = p | {"actual": round(float(z.loc[NOR, y]), 4)}
    return out


def hampton_roads():
    """Each city and county of Norfolk's metro: who lives there, and how segregated it is inside."""
    D = am.metro_names()
    T = acs_tracts({"b03002": ["B03002_E001"] + list(RACE.values()), "b19001": ["B19001_E001"] + POOR + RICH})
    T["cty"] = T.index.str[:5]
    H = T[T.cty.isin(D[D["CBSA Code"] == NOR].cty) & (T.B03002_E001 > 0)].copy()
    H["poor"], H["rich"] = H[POOR].sum(axis=1), H[RICH].sum(axis=1)
    rows = []
    for c, d in H.groupby("cty"):
        hh = d.B19001_E001.sum()
        rows.append(dict(county=c, name=HR_NAMES.get(c, c), people=int(d.B03002_E001.sum()), tracts=int(len(d)),
                         black_share=round(float(d.B03002_E004.sum() / d.B03002_E001.sum()), 3),
                         white_share=round(float(d.B03002_E003.sum() / d.B03002_E001.sum()), 3),
                         under_35k=round(float(d.poor.sum() / hh), 3), over_100k=round(float(d.rich.sum() / hh), 3),
                         d_bw_within=round(dissimilarity(d.B03002_E004, d.B03002_E003), 3) if len(d) >= 15 else None))
    g = H.groupby("cty")[["B03002_E004", "B03002_E003"]].sum()
    return dict(places=sorted(rows, key=lambda r: -r["people"]),
                d_bw_metro=round(dissimilarity(H.B03002_E004, H.B03002_E003), 3),
                d_bw_cities_as_units=round(dissimilarity(g.B03002_E004, g.B03002_E003), 3))


def main():
    J = json.load(open(os.path.join(OUT, "metros.json")))
    M = pd.DataFrame(J["metros"]).set_index("cbsa")
    C = pd.DataFrame(json.load(open(os.path.join(OUT, "norfolk_cars.json")))["metros"]["metros"]).set_index("cbsa")
    S = metro_indices(M)
    R = M[["name", "near", "ldens", "inc", "walk_share", "walked", "driven", "miles"]].join(
        C[["veh_hh", "carless"]]).join(S)
    R["linc"] = np.log(R.inc)
    R["nemw"] = R.name.str.split(", ").str[1].str[:2].isin(NE_MW).astype(float)
    ranks = {k: rank(R[k]) for k in ["d_bw", "h_race", "h_race_between_counties", "between_share",
                                     "black_isolation", "black_share", "d_inc", "h_inc"]}
    corr = R[list(INDICES) + ["near", "ldens", "linc", "black_share"]].corr().round(2).to_dict()
    hr = hampton_roads()
    out = dict(indices=INDICES, outcomes=OUTCOMES, norfolk=ranks, corr=corr, slopes=slopes(R), hampton_roads=hr,
               metros=[dict(cbsa=k, name=r["name"], **{c: (None if pd.isna(r[c]) else float(r[c])) for c in
                       ["tracts", "counties", "black_share", "d_bw", "h_race", "h_race_between_counties",
                        "between_share", "black_isolation", "d_inc", "h_inc", "walk_share", "veh_hh", "carless"]})
                       for k, r in R.sort_values("h_race", ascending=False).iterrows()])
    with open(os.path.join(OUT, "segregation.json"), "w") as f:
        json.dump(out, f, indent=1)
    print(json.dumps(ranks, indent=1))
    print(pd.DataFrame(corr).loc[list(INDICES)].to_string())
    for y in OUTCOMES:
        for x in INDICES:
            s = out["slopes"][y][x]
            print(f"{y:10s} {x:7s}", {k: (v["per_sd"], v["ci90"], v["p"]) for k, v in s.items() if k != "norfolk_predicted"},
                  s["norfolk_predicted"])
    print(R.sort_values("h_race", ascending=False)[["name", "d_bw", "h_race", "between_share", "d_inc", "black_share"]]
          .round(3).head(12).to_string())
    print(pd.DataFrame(hr["places"]).to_string())
    print({k: v for k, v in hr.items() if k != "places"})


if __name__ == "__main__":
    main()
