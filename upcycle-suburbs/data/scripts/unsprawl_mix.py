"""Live, work and play by floor area: Norfolk today, the ground the Unsprawled model gives back, keeps and builds on, and
what its new city would be if every resident and job kept today's space, against Cushman & Wakefield and Places
Platform's "Reimagining Cities: Disrupting the Urban Doom Loop" (2024). Jason: "debug the model and figure out why we
have so much less commercial - what distribution do we have vs what distribution are we aiming for?"

The report's shares are of real estate inventory by square foot. Its optimal mix for walkable urban places (WalkUPs)
averages 42.0% work (90% band 23.8-61.7%), 31.8% live and 26.2% play; downtowns average 15.9 / 69.7 / 14.5 (live, work,
play; p. 75 and summary); and WalkUPs are "not bedroom communities, where residential tends to be between 80% to 90% of
all inventory." Those figures are as read from the report in the 2026-11-26 session; the report's own definitions of
work and play aren't restated here, so the assessor classes are mapped by us:

  live   homes of every kind, apartments, retirement homes, rooming houses, mobile home parks, public and military housing
  work   offices, medical offices, banks, warehouses, garages, industrial, hospitals, private schools
  play   shops, shopping centres, restaurants, bars, hotels, motels, day care, fitness, bowling, clubs, entertainment
  civic  untaxed (government, public schools, universities, churches): left out of the mix, as commercial inventory
         counts leave it out

Floor area is the assessor's residential finished living area plus commercial building area, placed at the parcel's
centre on the model's 100 m squares. Parcels whose LRSN has no parcel shape (mostly condominium units) are left out of
the per-square figures, so those use ratios, not totals. People are the model's (unsprawl.json); jobs are LODES 2024 (no
uniformed military), moved as the model moves them: from ground given back to the nearest square of the new city.

Outputs data/output/norfolk_mix.json.
"""
import json
import os

import numpy as np
import pandas as pd
from scipy.spatial import cKDTree

import twin
import unsprawl as U
import unsprawl_ledger as UL

OUT = os.path.join(os.path.dirname(__file__), "..", "output", "norfolk_mix.json")
WALKUP = dict(live=31.8, work=42.0, play=26.2, work_band=[23.8, 61.7])
DOWNTOWN = dict(live=15.9, work=69.7, play=14.5)
PLAY = {"410", "411", "417", "418", "420", "421", "422", "423", "425", "426", "427", "428", "429", "430", "431", "436",
        "437", "438", "439", "440", "453", "454", "464", "465", "467", "468", "469", "471", "479", "496"}
LIVE_C = {"401", "402", "403", "404", "405", "406", "407", "408", "409", "415", "419", "602", "622", "672"}


def use(pu, code):
    if pu in UL.HOMES or code in LIVE_C:
        return "live"
    if code in PLAY:
        return "play"
    if pu in ("Industrial", "Commercial"):
        return "work"
    if pu == "Non-Taxable":
        return "civic"
    return None


def shares(d):
    t = d["live"] + d["work"] + d["play"]
    return {k: round(100 * d[k] / t, 1) for k in ("live", "work", "play")}


def main():
    P = json.load(open(UL.PAGE_IN))
    ny, nx, C = P["ny"], P["nx"], P["cell_km"]
    Ci = {k: i for i, k in enumerate(P["classes"])}
    c0 = UL.unpack(P["today"]["classes"], np.uint8, (ny, nx))
    c1 = UL.unpack(P["after"]["classes"], np.uint8, (ny, nx))
    p0 = UL.unpack(P["today"]["pop"], np.uint16, (ny, nx)) / 4
    p1 = UL.unpack(P["after"]["pop"], np.uint16, (ny, nx)) / 4
    f = twin.FRAMES["hr"]
    X0, YT = -twin.W_KM / 2, twin.H_KM / 2
    X, Y = np.meshgrid(X0 + C * (np.arange(nx) + 0.5), YT - C * (np.arange(ny) + 0.5))
    nor = UL.norfolk_mask(f, X, Y) & (c0 != Ci["water"])
    city = np.isin(c1, [Ci["residential"], Ci["mixed"]])
    back = np.isin(c1, [Ci["given back"], Ci["marsh"]])
    kept = np.isin(c1, [Ci["industrial"], Ci["military"], Ci["open"]])
    J = U.jobs_grid(f)
    Jn = J.copy()                                                            # rule 7 of unsprawl.py, reproduced
    src = back & (J > 0)
    cy, cx = np.nonzero(city)
    _, i = cKDTree(np.c_[cy, cx]).query(np.c_[np.nonzero(src)])
    Jn[src] = 0
    np.add.at(Jn, (cy[i], cx[i]), J[src])

    a = pd.read_csv(os.path.join(UL.RAW, "assessments.csv"), dtype=str)
    for c in ("residential_finished_living", "commercial_building_area"):
        a[c] = pd.to_numeric(a[c], errors="coerce").fillna(0)
    a["sf"] = a.residential_finished_living + a.commercial_building_area
    a["u"] = [use(pu, str(cd)[:3]) for pu, cd in zip(a.property_use, a.property_class_description)]
    city_sf = a.groupby("u").sf.sum().to_dict()
    lr = {str(l): (u, s) for l, u, s in zip(a.lrsn, a.u, a.sf) if u and s > 0}
    grid = {u: np.zeros((ny, nx)) for u in ("live", "work", "play", "civic")}
    for ft, q in UL.geoms("parcels", f):
        v = lr.get(str(ft["properties"].get("LRSN")))
        if not v:
            continue
        x, y = q.representative_point().coords[0]
        r, c = int((YT - y) // C), int((x - X0) // C)
        if 0 <= r < ny and 0 <= c < nx:
            grid[v[0]][r, c] += v[1]
    on = lambda m: {u: float(g[m & nor].sum()) for u, g in grid.items()}
    ground = {k: on(m) for k, m in (("new_city", city), ("given_back", back), ("kept", kept))}
    # space a resident and a job, on the ground that is homes, shops and offices today (new city + given back)
    g = {u: ground["new_city"][u] + ground["given_back"][u] for u in grid}
    m = (city | back) & nor
    sf_res, sf_job = g["live"] / p0[m].sum(), (g["work"] + g["play"]) / J[m].sum()
    res1, jobs1 = float(p1[city & nor].sum()), float(Jn[city & nor].sum())
    nonres = jobs1 * sf_job / (jobs1 * sf_job + res1 * sf_res)
    every_job = J.sum() * sf_job / (J.sum() * sf_job + p1[city].sum() * sf_res)
    # a WalkUP-mix square at the model's density (a square's homes for floors_k people, all its floor area at the mix)
    F = P["stats"]["floors_k"] * sf_res
    centre = dict(residents=round(WALKUP["live"] / 100 * F / sf_res), jobs=round((1 - WALKUP["live"] / 100) * F / sf_job))
    out = dict(
        walkup=WALKUP, downtown=DOWNTOWN, bedroom_live=[80, 90],
        norfolk_today=dict(sf_m={k: round(v / 1e6, 2) for k, v in city_sf.items() if k}, mix=shares(city_sf)),
        ground_today={k: dict(mix=shares(v), sf_m={u: round(x / 1e6, 2) for u, x in v.items()}) for k, v in ground.items()},
        people=dict(norfolk_today=round(float(p0[nor].sum())), norfolk_after=round(float(p1[nor].sum())),
                    new_city_today=round(float(p0[city & nor].sum())), new_city_after=round(res1)),
        jobs=dict(norfolk_today=round(float(J[nor].sum())), new_city_today=round(float(J[city & nor].sum())),
                  new_city_after=round(jobs1), given_back_today=round(float(J[back & nor].sum())),
                  kept=round(float(J[kept & nor].sum())), region=round(float(J.sum())),
                  region_new_city_after=round(float(Jn[city].sum()))),
        sf_per_resident=round(sf_res), sf_per_job=round(sf_job),
        new_city_after=dict(live=round(100 * (1 - nonres), 1), work_play=round(100 * nonres, 1)),
        every_regional_job_in_new_city=dict(live=round(100 * (1 - every_job), 1), work_play=round(100 * every_job, 1)),
        walkup_square=centre, walkup_squares_for_new_city_jobs=round(jobs1 / centre["jobs"]),
        new_city_squares=int((city & nor).sum()),
        jobs_per_resident=dict(new_city_after=round(jobs1 / res1, 2),
                               homes_shops_offices_today=round(float(J[m].sum() / p0[m].sum()), 2)),
    )
    json.dump(out, open(OUT, "w"), indent=1)
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
