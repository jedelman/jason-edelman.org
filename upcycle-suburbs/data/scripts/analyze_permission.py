"""Permission: what Norfolk's ban on shops in its single-family districts costs, in shops, home values, rents and taxes.

Every single-family district in Norfolk leaves convenience stores and other retail out (research/virginia-law.md).
The synthesis (analyze_city.py) found 19 leagues, 22,361 homes, with connected streets and no shops within a walk,
77% of their parcel acres zoned single-family. This asks what permission would bring there. Each part says what it
rests on:

  1. Measured: the shops there are. Small shops are the assessor's classes 418 (retail with apartments over), 420
     (small retail), 428 (convenience market), 429 (other retail building), 430 (restaurant/bar), 431 (bar/tavern),
     439 (other food service) and 440 (dry cleaning/laundry); one is off a fast road when its parcel point is 150 ft or
     more from a street posted 35 mph or more. Counted by league kind, and listed where they stand on residentially
     zoned lots (SF- and MF- districts), which the code leaves nonconforming. Households, renter share, median
     household income and median gross rent by kind (ACS 2019-2023 block groups, shared to 2020 blocks by housing
     units; medians weighted by households or renters), homes per land acre, and the median home's count of homes
     within a 5-minute walk (1,320 ft on the walk graph).
  2. Measured (a cross-section): what a short walk to a small shop is worth. Study 4's sales (single-family, sold
     2020 or later for $50,000+), log price on bands of the walk to the nearest small shop off a fast road (under 300
     ft, 300-660, 660-1,320, 1,320-2,640, against farther), with log living area, log lot, log distance to a fast
     road, decade built, year sold and civic league; 90% intervals from resampling leagues (200 draws). The same bands
     against Study 1's shop clusters, which mostly sit on fast roads, for contrast.
  3. Modelled: the ceiling. The small shops the streets-no-shops leagues would have at the "both" leagues' rate per
     home, then scaled by their thinner walksheds (the ratio of the median homes within a 5-minute walk). It's how
     many the streets could carry if they came to look like the gridded neighbourhoods that have shops, not a
     forecast of how many would open.
  4. Modelled: where N shops would go and what they would move. Greedy siting at street corners (3+ ways) inside the
     streets-no-shops leagues and 150 ft or more from a fast road: each pick is the corner that brings the most homes
     newly within a 5-minute walk of any shop (a Study 1 cluster or a small shop). For N shops, each residential
     parcel's walk to a small shop off a fast road is recomputed, its band moves, and its taxable value moves by the
     band coefficients, under every bootstrap draw, so the interval carries the model's uncertainty. Renters' rent
     moves by the same share, at the block group's median gross rent, as if rents follow values. Tax at $1.23 per
     $100 (FY2026).
  5. Modelled from borrowed figures: spending. The 19 leagues' households times the BLS Consumer Expenditure Survey's
     2025 means for the South (what a corner shop sells: food at home, alcohol, housekeeping supplies, personal care;
     and food away from home apart), set against the metro's average convenience store's sales (2022 Economic Census)
     and a practitioner's rule for households per corner store. The constants and their sources are below.

Limits: the price model is a cross-section. Shops locate where they expect trade, and a neighbour of a shop is also a
neighbour of its parking, deliveries and late hours; within-league comparison and the fast-road control take out
some of that, not all. It's estimated on single-family sales and applied to every residential parcel. LODES and the
assessor see buildings and jobs, not storefronts: a building of class 429 can hold several shops, or none if vacant.
Greedy siting is the best case for coverage: real shops open where an owner finds a lot and a lender, not where a
model would put them. Rents following values is an assumption.

Reads data/raw/ (with fetch_behavior.py money's ACS tables) and data/output/norfolk_city.json; writes
data/output/norfolk_permission.json.

    python3 data/scripts/fetch_behavior.py money
    python3 data/scripts/analyze_permission.py      (~1 min)
"""
import json
import os
import time

import numpy as np
import pandas as pd
import shapely
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
from shapely import STRtree
from shapely.geometry import Point
from shapely.ops import unary_union

from analyze_exposure import SF, design
from analyze_spaces import geoms
from analyze_topology import FAST, speed
from walkgraph import RAW, TO_FT, walk_graph

HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, "../output")
SMALL = {"418", "420", "428", "429", "430", "431", "439", "440"}
OFF = 150                       # ft from a fast road, for a shop to count as off it
Q = 1320.0                      # a 5-minute walk, ft (a quarter mile)
BANDS = [(0, 300), (300, 660), (660, 1320), (1320, 2640)]
DRAWS, SEED = 200, 2026
TAX = 0.0123                    # FY2026, $1.23 per $100 (as build_study1.py)
RES = SF + ["Duplex", "Triplex", "Fourplex", "Condominium", "Apartment"]
# Borrowed, for the spending part (each checked against its source, 2026-12-06):
# BLS Consumer Expenditure Survey 2025, Table 1800 (region of residence), South, mean per consumer unit
# (https://www.bls.gov/cex/tables/calendar-year/mean-item-share-average-standard-error/cu-region-1-year-average-2025.xlsx)
CEX_SOUTH = {"food at home": 5280, "alcoholic beverages": 438, "housekeeping supplies": 751,
             "personal care products and services": 842, "food away from home": 3593}
# Census, 2022 Economic Census (EC2244BASIC), NAICS 445131 convenience retailers, Virginia Beach-Chesapeake-Norfolk
# metro: 317 establishments, $442,568,000 in sales (Norfolk city's own row is withheld)
CONV = dict(establishments=317, sales=442_568_000)
# Gibbs, "Corner stores can anchor a neighborhood", CNU Public Square, 2020-02-10: "Approximately 800 to 1,000
# households are necessary to support the average corner store" (a practitioner's rule, no data given)
GIBBS = (800, 1000)
# Cushman & Wakefield | Thalhimer, Hampton Roads Retail MarketBeat Q3 2026: Norfolk average asking rent, triple net,
# all tracked retail space
ASK = 14.75
NS = (10, 25, 50, 75, 100)      # shop counts reported on the coverage curve
SCEN = (25, 75)                 # shop counts carried through to values and rents


def band(w):
    out = np.full(len(w), len(BANDS))
    for i, (a, b) in enumerate(BANDS):
        out[(w >= a) & (w < b)] = i
    return out


def wmed(v, w):
    o = np.argsort(v)
    v, w = np.asarray(v)[o], np.asarray(w)[o]
    ok = np.isfinite(v) & (w > 0)
    v, w = v[ok], w[ok]
    if not len(v):
        return None
    c = np.cumsum(w)
    return float(v[np.searchsorted(c, c[-1] / 2)])


def fit(S, col, extra):
    """Band coefficients on S[col], point estimate and DRAWS league-resampled draws (log points)."""
    xs = [f"b{i}" for i in range(len(BANDS))]
    for i, (a, b) in enumerate(BANDS):
        S[xs[i]] = ((S[col] >= a) & (S[col] < b)).astype(float)
    X, y = design(S, xs + ["lsf", "llot"] + extra, ["dec", "yr", "league"]), S.ly.values
    k = len(BANDS)
    b0 = np.linalg.lstsq(X, y, rcond=None)[0][1:1 + k]
    rng = np.random.default_rng(SEED)
    g = S.league.values
    gi = {u: np.nonzero(g == u)[0] for u in np.unique(g)}
    ug = np.array(list(gi))
    dr = []
    for _ in range(DRAWS):
        i = np.concatenate([gi[u] for u in rng.choice(ug, len(ug))])
        dr.append(np.linalg.lstsq(X[i], y[i], rcond=None)[0][1:1 + k])
    return b0, np.array(dr), [int(S[x].sum()) for x in xs] + [int((S[col] >= BANDS[-1][1]).sum())]


def bands_out(b0, dr, n):
    lab = [f"under {BANDS[0][1]:,} ft"] + [f"{a:,}-{b:,} ft" for a, b in BANDS[1:]]
    lo, hi = np.percentile(dr, [5, 95], axis=0)
    return [dict(band=lab[i], sales=n[i], effect=[float(np.expm1(b0[i])), float(np.expm1(lo[i])), float(np.expm1(hi[i]))])
            for i in range(len(BANDS))] + [dict(band=f"{BANDS[-1][1]:,} ft or more (the reference)", sales=n[-1])]


def main():
    t = time.time()
    C = json.load(open(os.path.join(OUT, "norfolk_city.json")))
    kind = {r["league"]: r["kind"] for r in C["axes"]["table"]}
    target = sorted(k for k, v in kind.items() if v == "streets, no shops")
    G, nodes, main_ids, _, _, info = walk_graph()
    n = info["nodes"]
    kd = cKDTree(nodes[main_ids])
    fast = [g for p, g in geoms("streets") if (speed(p) or 0) >= FAST]
    ftree = STRtree(fast)

    # Parcels: class, zone, distance to a fast road, snapped to the walk graph.
    P = pd.read_csv(os.path.join(RAW, "norfolk_parcels_joined.csv"), dtype={"gpin": str, "code": str})
    P = P[P.x.notna()].drop_duplicates("gpin").reset_index(drop=True)
    P["dfast"] = ftree.query_nearest(shapely.points(P.x.values, P.y.values), return_distance=True,
                                     all_matches=False)[1]
    P["snap"], k = kd.query(P[["x", "y"]].to_numpy())
    P["node"] = main_ids[k]
    P["kind"] = P.league.map(kind)
    P["small"] = P.code.isin(SMALL)
    P["off"] = P.small & (P.dfast >= OFF)
    D_off = dijkstra(G, indices=np.unique(P.node[P.off].to_numpy()), min_only=True)
    P["w_off"] = D_off[P.node] + P.snap

    # Blocks: homes, households, renters, income, rent, by league.
    lg = [(p["LEAGUE"].strip(), g) for p, g in geoms("civic_leagues")]
    ltree = STRtree([g for _, g in lg])
    b = pd.read_csv(os.path.join(RAW, "census_blocks_2020.csv"), dtype={"GEOID": str})
    xy = np.array([TO_FT(float(x), float(y)) for x, y in zip(b.INTPTLON, b.INTPTLAT)])
    b["x"], b["y"] = xy[:, 0], xy[:, 1]
    b["league"] = [next((lg[i][0] for i in ltree.query(Point(x, y), predicate="intersects")), None) for x, y in xy]
    b["kind"] = b.league.map(kind)
    b["bg"] = b.GEOID.str[:12]

    def acs(tab):
        a = pd.read_csv(os.path.join(RAW, f"acs_{tab}_bg.csv"))
        return a.set_index(a.GEO_ID.str[-12:])
    inc, rent, ten = acs("b19013"), acs("b25064"), acs("b25003")
    hu_bg = b.groupby("bg").HU100.transform("sum")
    share = (b.HU100 / hu_bg).where(hu_bg > 0, 0)
    b["households"] = share * b.bg.map(ten.B25003_E001).fillna(0)
    b["renters"] = share * b.bg.map(ten.B25003_E003).fillna(0)
    b["income"] = b.bg.map(inc.B19013_E001).where(lambda s: s > 0)
    b["rent"] = b.bg.map(rent.B25064_E001).where(lambda s: s > 0)
    b["snap"], k = kd.query(xy)
    b["node"] = main_ids[k]
    b["w_off"] = D_off[b.node] + b.snap
    hu_at = np.bincount(b.node, weights=b.HU100, minlength=n)
    within = {}
    src = np.unique(b.node[b.HU100 > 0])
    for i in range(0, len(src), 500):
        c = src[i:i + 500]
        within.update(zip(c, (dijkstra(G, indices=c, limit=Q) <= Q) @ hu_at))
    b["homes_5min"] = b.node.map(within)
    print(f"parcels, blocks, walks ({time.time() - t:.0f}s)", flush=True)

    # 1. The shops there are, and the people around them.
    kinds = []
    for kname, g in b[b.kind.notna()].groupby("kind"):
        p = P[P.kind == kname]
        h = g[g.HU100 > 0]
        kinds.append(dict(kind=kname, leagues=int(sum(v == kname for v in kind.values())), homes=int(g.HU100.sum()),
                          households=int(round(g.households.sum())),
                          renter_share=round(float(g.renters.sum() / g.households.sum()), 3),
                          median_income=wmed(g.income, g.households), median_rent=wmed(g.rent, g.renters),
                          homes_per_land_acre=round(float(g.HU100.sum() / (g.AREALAND.sum() / 4046.8564224)), 1),
                          median_homes_within_5min=wmed(h.homes_5min, h.HU100),
                          small_shops=int(p.small.sum()), small_shops_off_fast=int(p.off.sum()),
                          homes_per_small_shop=round(float(g.HU100.sum() / p.small.sum()), 1)))
    K = {r["kind"]: r for r in kinds}
    zone = P.zone.fillna("")
    res_zone = zone.str.match(r"^(SF|MF)-")
    legacy = P[P.small & res_zone]
    legacy_rows = [dict(league=r.league, zone=r.zone, cls=r.code, year_built=None if pd.isna(r.year_built) else int(r.year_built),
                        commercial_sf=None if pd.isna(r.commercial_sf) else int(r.commercial_sf), kind=r.kind)
                   for r in legacy.sort_values(["zone", "league"]).itertuples()]
    print(f"small shops {int(P.small.sum())} ({int(P.off.sum())} off a fast road); on SF/MF lots {len(legacy)}",
          flush=True)

    # 2. What a short walk to a small shop is worth.
    W = pd.read_csv(os.path.join(RAW, "norfolk_parcel_walk.csv"), dtype={"gpin": str}).drop_duplicates("gpin")
    A = pd.read_csv(os.path.join(RAW, "assessments.csv"), dtype={"gpin": str},
                    usecols=["gpin", "transfer_date", "consideration", "residential_finished_living",
                             "land_square_footage", "improvement_year_built"]).drop_duplicates("gpin")
    H = P[P.use.isin(SF)].merge(W[["gpin", "walk_shop_ft"]], on="gpin", how="left").merge(A, on="gpin", how="left")
    H["league"] = H.league.fillna("none").astype(str)
    H["td"] = pd.to_datetime(H.transfer_date, errors="coerce")
    S = H[(H.td >= "2020-01-01") & (H.consideration >= 50000) & (H.residential_finished_living > 400)
          & (H.land_square_footage > 500) & H.walk_shop_ft.notna()].copy()
    S["ly"], S["lsf"], S["llot"] = (np.log(S.consideration), np.log(S.residential_finished_living),
                                    np.log(S.land_square_footage))
    S["la"] = np.log(S.dfast + 100)
    S["dec"] = (S.improvement_year_built.fillna(0) // 10).astype(int)
    S["yr"] = S.td.dt.year
    b0, dr, nb = fit(S, "w_off", ["la"])
    c0, cdr, cnb = fit(S, "walk_shop_ft", ["la"])
    B = np.vstack([np.append(b0, 0), np.column_stack([dr, np.zeros(len(dr))])])   # row 0 the point; last, the reference
    print(f"sales {len(S)}: small shop off a fast road {np.round(np.expm1(b0), 3)}; Study 1 cluster "
          f"{np.round(np.expm1(c0), 3)} ({time.time() - t:.0f}s)", flush=True)

    # 3. The ceiling.
    both, tgt = K["both"], K["streets, no shops"]
    ceiling = {}
    for key, col in (("all small shops", "small_shops"), ("off a fast road", "small_shops_off_fast")):
        rate = both[col] / both["homes"]
        thin = tgt["median_homes_within_5min"] / both["median_homes_within_5min"]
        ceiling[key] = dict(both_homes_per_shop=round(1 / rate, 1), there_now=tgt[col],
                            at_both_rate=round(tgt["homes"] * rate), density_scaled=round(tgt["homes"] * rate * thin),
                            added=[round(tgt["homes"] * rate * thin) - tgt[col], round(tgt["homes"] * rate) - tgt[col]])

    # 4. Where N shops would go, and what they'd move.
    area = unary_union([g for nm, g in lg if nm in target])
    on_main = np.zeros(n, bool)
    on_main[main_ids] = True
    deg = np.asarray(((G + G.T) > 0).sum(1)).ravel()
    dnode = ftree.query_nearest(shapely.points(nodes[:, 0], nodes[:, 1]), return_distance=True, all_matches=False)[1]
    cand = np.nonzero(on_main & (deg >= 3) & shapely.contains_xy(area, nodes[:, 0], nodes[:, 1]) & (dnode >= OFF))[0]
    cl = pd.read_csv(os.path.join(RAW, "norfolk_shop_blocks.csv"))
    ck = kd.query(cl[["x", "y"]].to_numpy())[1]
    D_any = dijkstra(G, indices=np.unique(np.concatenate([main_ids[ck], P.node[P.small].to_numpy()])), min_only=True)
    Hb = b[b.HU100 > 0].reset_index(drop=True)
    Hb["w_any"] = D_any[Hb.node] + Hb.snap
    hu = Hb.HU100.to_numpy().astype(float)
    in_t = Hb.league.isin(target).to_numpy()
    covered = (Hb.w_any <= Q).to_numpy().copy()
    rows_at = pd.Series(np.arange(len(Hb))).groupby(Hb.node.values).apply(np.array).to_dict()
    snap_b = Hb.snap.to_numpy()
    reach = []
    for i in range(0, len(cand), 400):
        for row in dijkstra(G, indices=cand[i:i + 400], limit=Q):
            hit = [r for nd in np.nonzero(np.isfinite(row))[0] if nd in rows_at for r in rows_at[nd]
                   if row[nd] + snap_b[r] <= Q]
            reach.append(np.array(hit, int))
    chosen, gain, gain_t = [], [], []
    when = np.where(covered, 0, -1)                 # the shop count at which each home block came within the walk
    while True:
        best, bg = -1, 0.0
        for j, r in enumerate(reach):
            if len(r):
                v = hu[r][~covered[r]].sum()
                if v > bg:
                    best, bg = j, v
        if best < 0:
            break
        r = reach[best][~covered[reach[best]]]
        chosen.append(int(cand[best]))
        gain.append(bg)
        gain_t.append(float(hu[r][in_t[r]].sum()))
        when[r] = len(chosen)
        covered[reach[best]] = True
    cg, ct = np.cumsum(gain), np.cumsum(gain_t)
    curve = [dict(shops=N, homes_newly_within_5min=int(cg[N - 1]), of_them_in_these_leagues=int(ct[N - 1]),
                  last_shop_adds=int(gain[N - 1])) for N in NS if N <= len(cg)]
    print(f"candidate corners {len(cand)}; greedy stops at {len(chosen)} shops, {int(cg[-1])} homes "
          f"({time.time() - t:.0f}s)", flush=True)
    far_t = int(hu[in_t & (Hb.w_any > Q).to_numpy()].sum())

    R = P[P.use.isin(RES) & (P.taxable_value > 0)]
    tv = R.taxable_value.to_numpy()
    renters, grent = Hb.renters.to_numpy(), Hb.rent.fillna(0).to_numpy()
    scen = []
    for N in SCEN:
        if N > len(chosen):
            continue
        Dn = dijkstra(G, indices=np.array(chosen[:N]), min_only=True)
        w0 = R.w_off.to_numpy()
        w1 = np.minimum(w0, Dn[R.node] + R.snap.to_numpy())
        moved = band(w1) != band(w0)
        dv = (tv * np.expm1(B[:, band(w1)] - B[:, band(w0)])).sum(1)
        h0 = Hb.w_off.to_numpy()
        h1 = np.minimum(h0, Dn[Hb.node] + snap_b)
        hm = band(h1) != band(h0)
        dr_ = (renters * grent * 12 * np.expm1(B[:, band(h1)] - B[:, band(h0)])).sum(1)
        rh = float(renters[hm].sum())

        def ci(v, scale=1.0):
            return [float(v[0] * scale), float(np.percentile(v[1:], 5) * scale), float(np.percentile(v[1:], 95) * scale)]
        scen.append(dict(shops=N, parcels_moved=int(moved.sum()), value_of_parcels_moved=float(tv[moved].sum()),
                         parcels_newly_within_300ft=int(((w1 < 300) & (w0 >= 300)).sum()),
                         value_change=ci(dv), share_of_value_moved=ci(dv, 1 / tv[moved].sum()),
                         tax_per_year=ci(dv, TAX), renter_households_moved=round(rh),
                         rent_per_year=ci(dr_), rent_per_renter_household_per_month=ci(dr_, 1 / rh / 12),
                         mean_monthly_rent_of_renters_moved=float((renters[hm] * grent[hm]).sum() / renters[hm][grent[hm] > 0].sum())))
        s = scen[-1]
        print(f"  {N} shops: {s['parcels_moved']} parcels move band; value {s['value_change'][0] / 1e6:+.1f}M "
              f"[{s['value_change'][1] / 1e6:+.1f}, {s['value_change'][2] / 1e6:+.1f}]; rent per renter household "
              f"${s['rent_per_renter_household_per_month'][0]:+.0f}/mo", flush=True)

    # 5. Spending (modelled from borrowed figures).
    hh = tgt["households"]
    goods = sum(v for k, v in CEX_SOUTH.items() if k != "food away from home")
    per_store = CONV["sales"] / CONV["establishments"]
    legacy_sf = float(np.median([r["commercial_sf"] for r in legacy_rows if r["commercial_sf"]]))
    spending = dict(households=hh, cex_south=CEX_SOUTH, goods_per_household=goods,
                    goods_pool=hh * goods, food_away_pool=hh * CEX_SOUTH["food away from home"],
                    convenience_sales_per_store=per_store,
                    stores=[dict(shops=N, sales_at_metro_mean=N * per_store, share_of_goods_pool=N * per_store / (hh * goods))
                            for N in SCEN],
                    gibbs_corner_stores=[round(hh / GIBBS[1]), round(hh / GIBBS[0])],
                    legacy_median_commercial_sf=legacy_sf, asking_rent_per_sf=ASK, legacy_median_rent=legacy_sf * ASK)

    out = dict(
        method=__doc__.split("Limits:")[0].strip(), limits="Limits:" + __doc__.split("Limits:")[1].split("Reads")[0].rstrip(),
        target_leagues=target, kinds=kinds, legacy_small_shops_on_residential_lots=legacy_rows,
        small_shops=int(P.small.sum()), small_shops_off_fast=int(P.off.sum()),
        price=dict(sales=len(S), small_shop_off_fast=bands_out(b0, dr, nb), study1_cluster=bands_out(c0, cdr, cnb)),
        ceiling=ceiling,
        siting=dict(candidate_corners=int(len(cand)), homes_beyond_5min_in_these_leagues=far_t, curve=curve,
                    homes_citywide=int(hu.sum()), homes_within_5min_now=int(hu[(Hb.w_any <= Q).to_numpy()].sum()),
                    saturates_at=len(chosen), homes_at_saturation=int(cg[-1]), cumulative=[int(v) for v in cg],
                    sites=[[round(float(nodes[c, 0])), round(float(nodes[c, 1]))] for c in chosen],
                    home_blocks=[[round(float(r.x)), round(float(r.y)), int(r.HU100), int(w)]
                                 for r, w in zip(Hb[in_t].itertuples(), when[in_t])]),
        scenarios=scen, spending=spending, tax_rate=TAX)
    with open(os.path.join(OUT, "norfolk_permission.json"), "w") as f:
        json.dump(out, f, indent=1)
    print(f"wrote norfolk_permission.json ({time.time() - t:.0f}s)")


if __name__ == "__main__":
    main()
