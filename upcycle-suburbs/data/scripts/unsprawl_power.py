"""Who gains and who loses, city by city, in Unsprawled (scripts/unsprawl.py, the five-floor layout with rule 11).

The seven cities are independent: each has its own council, its own tax roll and its own zoning. The model ignores
their lines. It puts people on the busiest dry built ground in the frame, wherever that is. This adds up what that
does to each city, and then asks what it would cost to respect the lines.

Two layouts, same people, same rules 1 to 11:
  region   the model as it stands: the busiest dry built ground anywhere.
  home     each city houses its own people on its own busiest dry built ground (unsprawl.transform's home switch).
           Nobody crosses a city line unless their city runs out of dry built ground the rules allow.

For each, by city: residents and jobs before and after, the ground kept as city and the ground given back. For each
layout as a whole: the kinds of place a 15-minute walk keeps open (density_viability.py's thresholds), country within
half a mile, the first simple test (a frequent stop and a food shop within 500 m, every route frequent), the pieces
the city comes in, and how many people have to leave their own city at the least (the sum of each city's net loss).

Cities. Each 100 m square takes the city of the nearest census point (block groups' population centres, Census 2020,
and LODES workplace blocks), as in unsprawl_moves.py. Good away from the lines, approximate along them. Squares
outside the seven (York County, Poquoson, Isle of Wight) are "Elsewhere" and keep their own people in the home layout.

The frame is 44 x 36 km and holds only part of some cities (Newport News 23.5% of its residents, Suffolk 22%,
Chesapeake 65%): a city's row is the part of it inside the frame, so read Newport News and Suffolk as their edges.

Money by city is read from data/output/flows_five.json (unsprawl_flows.py, LAYOUT=five) and is for the region layout
only: Norfolk measured, the other six estimated there. By actor, Norfolk's measured paths are copied in the same way.

How far people move, for both layouts, is unsprawl_moves.py's own solve (the least total distance, the harbour by its
two crossings); the region column reproduces data/output/moves_five.json.

Not measured for the home layout: the routed needs, Aim for 100, the Saturday trip and the money. Those take the
reach chain and the flows on a second layout.

    python3 data/scripts/unsprawl_power.py        # after unsprawl.py and unsprawl_flows.py; writes data/output/power_five.json
"""
import csv
import json
import os
import sys

import numpy as np
from scipy.ndimage import label
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import analyze_twin as A
import twin
import unsprawl as U
import unsprawl_moves as M
from unsprawl_spectra import walkshed, wpct

DATA = os.path.normpath(os.path.join(HERE, ".."))
OUT = os.path.join(DATA, "output", "power_five.json")
CITIES = {"51700": "Newport News", "51650": "Hampton", "51740": "Portsmouth", "51710": "Norfolk",
          "51550": "Chesapeake", "51810": "Virginia Beach", "51800": "Suffolk"}
ORDER = ["Newport News", "Hampton", "Suffolk", "Portsmouth", "Norfolk", "Chesapeake", "Virginia Beach", "Elsewhere"]
C = U.C


def city_grid(H):
    """Each square's city (index into ORDER), by the nearest census point."""
    f = H["f"]
    s, w, n, e = twin.bbox(f, pad_km=3)
    ref, fips = [], []
    for r in csv.DictReader(open(os.path.join(DATA, "raw", "cenpop", "CenPop2020_Mean_BG51.txt"), encoding="utf-8-sig")):
        la, lo = float(r["LATITUDE"]), float(r["LONGITUDE"])
        if s <= la <= n and w <= lo <= e:
            ref.append(twin.to_km(f, lo, la)); fips.append(r["STATEFP"] + r["COUNTYFP"])
    for r in csv.DictReader(open(os.path.join(DATA, "raw", "lodes_blocks.csv"))):
        la, lo = float(r["lat"]), float(r["lon"])
        if s <= la <= n and w <= lo <= e:
            ref.append(twin.to_km(f, lo, la)); fips.append(r["block"][:5])
    _, i = cKDTree(np.array(ref)).query(H["pts"])
    return np.array([ORDER.index(CITIES.get(fips[j], "Elsewhere")) for j in i]).reshape(H["c"].shape)


def quotas(H, lab, k):
    """Squares each city needs for its own movers, summing to the model's n_cells exactly (largest remainder)."""
    mov = np.where(H["c"] == C["military"], 0.0, H["pop"])
    people = np.array([mov[lab == q].sum() for q in range(len(ORDER))])
    n_cells = int(np.ceil(people.sum() / k))
    want = people / people.sum() * n_cells
    q = np.floor(want).astype(int)
    for j in np.argsort(want - q)[::-1][:n_cells - q.sum()]:
        q[j] += 1
    return {i: int(v) for i, v in enumerate(q) if v > 0}


def by_city(H, lab, new, nc, chosen, Jn):
    c, pop, J = H["c"], H["pop"], H["J"]
    mil = c == C["military"]
    built0 = np.isin(c, [C["residential"], C["mixed"], C["commercial"]]) & (H["g"]["land"] >= 0.5)
    rows = {}
    for q, name in enumerate(ORDER):
        m = lab == q
        r0, r1 = float(pop[m & ~mil].sum()), float(new[m & ~mil].sum())
        rows[name] = dict(
            residents_today=round(r0), residents_after=round(r1), change=round(r1 - r0),
            change_share=round(r1 / r0 - 1, 3) if r0 else None, on_bases=round(float(pop[m & mil].sum())),
            jobs_today=round(float(J[m].sum())), jobs_after=round(float(Jn[m].sum())),
            built_km2_today=round(float((built0 & m).sum()) * 0.01, 1),
            city_km2_after=round(float(((chosen | (nc == C["park"])) & m).sum()) * 0.01, 2),
            orchard_km2=round(float(((nc == C["given back"]) & m).sum()) * 0.01, 1),
            marsh_km2=round(float(((nc == C["marsh"]) & m).sum()) * 0.01, 1))
    tot0 = sum(v["residents_today"] for v in rows.values())
    tot1 = sum(v["residents_after"] for v in rows.values())
    for v in rows.values():
        v["share_of_residents_today"] = round(v["residents_today"] / tot0, 3)
        v["share_of_residents_after"] = round(v["residents_after"] / tot1, 3)
    return rows


def whole(H, new, nc, chosen, Jn, cap, thr, lab):
    park = nc == C["park"]
    foot = chosen | park
    foodn, _ = U.food_after(H, nc, chosen)
    st, _, _ = U.steps(new, H, chosen, cap, foodn, Jn)
    W = walkshed(new)
    live = new > 0
    kinds = np.searchsorted(thr, W[live], side="right").astype(float)
    k = wpct(kinds, new[live])
    lb, n = label(foot, structure=np.ones((3, 3)))
    sizes = np.bincount(lb.ravel())[1:]
    mov0 = np.where(H["c"] == C["military"], 0.0, H["pop"])
    mov1 = np.where(H["c"] == C["military"], 0.0, new)
    net = [float(mov1[lab == q].sum() - mov0[lab == q].sum()) for q in range(len(ORDER))]
    return dict(
        kinds_within_a_walk=dict(edge=k["p10"], quarter=k["p25"], median=k["p50"]),
        country_within_half_a_mile=U.country_share(H, new, foot),
        simple_test_every_route_frequent=st["every_route_frequent"]["both"],
        simple_test_todays_buses=st["today_service"]["both"],
        jobs_within_3_km=st["today_service"]["jobs_3km"],
        pieces=int(n), pieces_of_100_squares_or_more=int((sizes >= 100).sum()), largest_piece_squares=int(sizes.max()),
        residents_already_on_city_ground=round(float(H["pop"][chosen].sum() / mov0.sum()), 3),
        must_leave_their_city_at_least=round(-sum(x for x in net if x < 0)),
        homes_within_150_m_of_a_park=U.park_stats(new, chosen, park)["homes_within_m"]["150"])


def main():
    H, B = U.load_all()
    lab = city_grid(H)
    rate_b = float((B["P"].kind == "food").sum() / B["pop"].sum())
    cap = int(round(rate_b * H["pop"].sum()))
    V = json.load(open(os.path.join(DATA, "output", "density_viability.json")))
    thr = np.array(sorted(k["threshold_walk_people"] for k in V["kinds"] if k["threshold_walk_people"]))
    out = dict(cities=ORDER, layouts={})
    PAGE = json.load(open(M.PAGE_IN))
    elev0 = np.nan_to_num(H["elev"], nan=-9)
    built0 = np.isin(H["c"], [C["residential"], C["mixed"], C["commercial"]]) & (H["g"]["land"] >= 0.5)
    quota = quotas(H, lab, U.FLOORS_K)
    out["dry_built_ground"] = {ORDER[q]: dict(
        built_km2=round(float((built0 & (lab == q)).sum()) * 0.01, 1),
        dry_built_km2=round(float((built0 & (elev0 >= U.DRY_M) & (lab == q)).sum()) * 0.01, 1),
        city_km2_its_own_people_need=round(quota.get(q, 0) * 0.01, 2)) for q in range(len(ORDER))}
    for name, home in (("region", None), ("home", (lab, quota))):
        new, nc, chosen, info, Jn = U.transform(H, B, k=U.FLOORS_K, park_share=U.PARK_SHARE, home=home)
        L = dict(by_city=by_city(H, lab, new, nc, chosen, Jn), whole=whole(H, new, nc, chosen, Jn, cap, thr, lab),
                 finger_rounds=info["finger_rounds"], jobs_moved=info["jobs_moved"],
                 given_back_km2=round(float(np.isin(nc, [C["given back"], C["marsh"]]).sum()) * 0.01, 1))
        if home:
            L["ran_out_of_ground_squares"] = {ORDER[q]: n for q, n in info["home_short"].items()}
        mv = M.solve(dict(PAGE, classes=U.CLASSES5, lay=dict(classes=A.pack(nc, np.uint8),
                                                             pop=A.pack(np.round(new * 4).clip(0, 65535), np.uint16))), "lay")
        L["moves"] = {k: mv[k] for k in ("movers", "stayers", "median_km", "p90_km", "km_moved", "cross_harbour", "same_city", "bands_km")}
        L["moves"]["cross_a_city_line"] = mv["movers"] - mv["same_city"]
        print("  moves", json.dumps(L["moves"]), flush=True)
        out["layouts"][name] = L
        print(name, json.dumps(L["whole"]), flush=True)
        for c_, v in L["by_city"].items():
            print(f"  {c_:15} {v['residents_today']:>8,} -> {v['residents_after']:>8,} ({v['change']:+,})  jobs {v['jobs_today']:>7,} -> {v['jobs_after']:>7,}"
                  f"  city {v['city_km2_after']:5.2f} km2 of {v['built_km2_today']:5.1f} built; orchard {v['orchard_km2']}, marsh {v['marsh_km2']}", flush=True)
    F = json.load(open(os.path.join(DATA, "output", "flows_five.json")))
    R = F["climate_fund_region"]
    out["money_region_layout"] = dict(
        by_city={c_: {k: round(v[k]) for k in ("frame_households", "homes_given_back", "given_back_value", "swaps", "new_city_land")}
                 | dict(given_back_share=round(v["given_back_share"], 3)) for c_, v in R["by_city"].items()},
        fund=dict(new_city_land=round(R["uses"]["new_city_land"]), swaps=round(R["uses"]["swaps"]), total=round(R["uses"]["total"]),
                  charge_a_household_a_year=round(R["charge_per_household_a_year"]),
                  households_on_trust_ground_after=round(R["households_on_trust_ground"]["after"]),
                  share_of_what_the_market_would_take=round(R["fund_share_of_market_take"], 3)),
        note=R["note"])
    N = F["norfolk"]
    out["actors_norfolk"] = dict(
        present_value_a_household_or_unit=F["paths"],
        entities_share_of_rental_value=N["entity_share_value"],
        rental_units_on_ground_given_back=N["rental_units_given_back_share"],
        homes_on_new_city_ground=F["classes"]["norfolk"]["homes_on_new_city_ground"],
        homes_given_back=F["classes"]["norfolk"]["homes_given_back"],
        to_new_city_ground_under_the_market=round(F["classes"]["market"]["to_new_city_ground"]),
        note="unsprawl_flows.py, LAYOUT=five: Norfolk's assessor, the region layout")
    with open(OUT, "w") as fh:
        json.dump(out, fh, indent=1)
    print("wrote", OUT)


if __name__ == "__main__":
    main()
