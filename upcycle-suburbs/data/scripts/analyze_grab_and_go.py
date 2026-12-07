"""A test on the street: Ghent Grab and Go. Predictions written down before anyone counts.

Jason (12-06): "I see the same people walking and it's not many, so I do think a few of us are carrying the walks. The
corner shop to test is Ghent Grab n Go." The survey agrees with his eye: in Norfolk's metro the top tenth of adults
make 76% of the walks that aren't exercise, the most of the 52 metros (analyze_norfolk_walk.py). The question a shop
can answer: does a shop near homes bring new walkers, or do the same few walk to it?

The shop: GHENT GRAB AND GO, 230 W Olney Rd, licensed 2025-05-14 (the city's business licenses). The assessor's parcel
is 226 Olney Rd (gpin 1427990010): class 428, convenience market, built 1979, 5,140 sq ft, zoned D-AD, a downtown
district where shops are already allowed. So the test is about walking, not about permission. Across the street, 225
W Olney Rd (gpin 1427980703): apartments, class 406 (49 or more units, mid-rise), built 2023, after the 2020 census.

This writes down, from data already in hand:
  1. Who lives within a walk: homes and people within a 5- and 10-minute walk on the walk graph (1,320 and 2,640 ft),
     2020 census blocks, by civic league. The 2023 apartments aren't in that count; their walk is given apart.
  2. The other shops within reach: OpenStreetMap convenience stores and supermarkets, by walk.
  3. How far Norfolk walks to shop: the walk share of shop trips by trip length, the 52 metros against Norfolk's
     metro (2017 NHTS, trip weights), with the trips and households behind each.
  4. How far Ghent's homes are from a small shop: homes in the Ghent Neighborhood League and Ghent Square by walk to
     the nearest small shop (the permission study's assessor classes).

Then the predictions (in the output's "predictions"), so the count can prove them wrong.

Reads data/raw/ (fetch_norfolk.py, fetch_street_life.py, fetch_metros.py) and data/output/norfolk_walk.json; writes
data/output/norfolk_grab_and_go.json. About 1 min.

    python3 data/scripts/analyze_grab_and_go.py
"""
import json
import os

import numpy as np
import pandas as pd
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
from shapely import STRtree
from shapely.geometry import Point

from analyze_norfolk_walk import NOR, load
from analyze_permission import SMALL
from analyze_spaces import geoms
from walkgraph import RAW, TO_FT, walk_graph

HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, "../output")
SHOP = dict(name="Ghent Grab and Go", address="230 W Olney Rd", licensed="2025-05-14", gpin="1427990010")
APARTMENTS = dict(address="225 W Olney Rd", gpin="1427980703")
MINUTES = {5: 1320.0, 10: 2640.0}
TRIP_BANDS = [0, 0.25, 0.5, 1, 2]
TRIP_LABELS = ["a quarter mile or less", "a quarter to half a mile", "half a mile to a mile", "one to two miles"]
GHENT = ["Ghent Neighborhood League", "Ghent Square Community Association"]
SHOP_BANDS = [0, 660, 1320, 2640, np.inf]
SHOP_LABELS = ["under 660 ft", "660-1,320 ft (to 5 min)", "1,320-2,640 ft (5-10 min)", "over 2,640 ft"]


def main():
    G, nodes, main_ids, _, _, _ = walk_graph()
    kd = cKDTree(nodes[main_ids])

    def snap(xy):
        s, k = kd.query(xy)
        return s, main_ids[k]

    P = pd.read_csv(os.path.join(RAW, "norfolk_parcels_joined.csv"), dtype={"gpin": str, "code": str})
    P = P[P.x.notna()].drop_duplicates("gpin").reset_index(drop=True)
    P["snap"], P["node"] = snap(P[["x", "y"]].to_numpy())
    shop, apt = P[P.gpin == SHOP["gpin"]].iloc[0], P[P.gpin == APARTMENTS["gpin"]].iloc[0]
    d = dijkstra(G, indices=int(shop.node)) + shop.snap

    # 1. Who lives within a walk.
    b = pd.read_csv(os.path.join(RAW, "census_blocks_2020.csv"), dtype={"GEOID": str})
    xy = np.array([TO_FT(float(x), float(y)) for x, y in zip(b.INTPTLON, b.INTPTLAT)])
    b["snap"], b["node"] = snap(xy)
    b["walk"] = d[b.node] + b.snap
    lg = [(p["LEAGUE"].strip(), g) for p, g in geoms("civic_leagues")]
    lt = STRtree([g for _, g in lg])
    b["league"] = [next((lg[j][0] for j in lt.query(Point(x, y), predicate="intersects")), "(no league)") for x, y in xy]
    shed = {}
    for m, ft in MINUTES.items():
        h = b[(b.walk <= ft) & (b.HU100 > 0)]
        shed[f"{m} min"] = dict(homes_2020=int(h.HU100.sum()), people_2020=int(h.POP100.sum()),
                                by_league={k: int(v) for k, v in h.groupby("league").HU100.sum()
                                           .sort_values(ascending=False).items()})

    # 2. The other shops within reach.
    o = pd.read_csv(os.path.join(RAW, "osm_places.csv"))
    o = o[o.shop.isin(["convenience", "supermarket"])].copy()
    oxy = np.array([TO_FT(float(x), float(y)) for x, y in zip(o.lon, o.lat)])
    o["snap"], o["node"] = snap(oxy)
    o["walk"] = d[o.node] + o.snap
    near = [dict(name=r.name if isinstance(r.name, str) else "(unnamed)", kind=r.shop, walk_ft=round(r.walk))
            for r in o.sort_values("walk").itertuples() if r.walk <= MINUTES[10]]

    # 3. How far Norfolk walks to shop.
    T = load()[0]
    T["band"] = pd.cut(T.TRPMILES, TRIP_BANDS, labels=TRIP_LABELS)
    by_length = {}
    for key, g in (("52 metros", T), ("Norfolk's metro", T[T.HH_CBSA == NOR])):
        by_length[key] = [dict(length=str(lab), trips=int(len(z)), households=int(z.HOUSEID.nunique()),
                               walked_trips=int(z.walk.sum()),
                               walked_trips_by_one_household=int(z.groupby("HOUSEID").walk.sum().max()),
                               weight_of_largest_household=round(float(z.groupby("HOUSEID").WTTRDFIN.sum().max()
                                                                       / z.WTTRDFIN.sum()), 3),
                               walk_share=round(float(np.average(z.walk, weights=z.WTTRDFIN)), 3))
                          for lab, z in g.groupby("band", observed=True)]

    # 4. How far Ghent's homes are from a small shop.
    small = P[P.code.isin(SMALL)]
    D_small = dijkstra(G, indices=np.unique(small.node), min_only=True)
    D_osm = dijkstra(G, indices=np.unique(o.node), min_only=True)
    gh = b[b.league.isin(GHENT) & (b.HU100 > 0)].copy()
    ghent = {}
    for key, D in (("small shop (assessor)", D_small), ("convenience store or supermarket (OpenStreetMap)", D_osm)):
        w = D[gh.node] + gh.snap
        cut = pd.cut(w, SHOP_BANDS, labels=SHOP_LABELS, right=False)
        tot = gh.HU100.sum()
        ghent[key] = {str(k): round(float(v / tot), 3) for k, v in gh.HU100.groupby(cut, observed=False).sum().items()}
    ghent["homes_2020"] = int(gh.HU100.sum())

    g5, g10 = shed["5 min"]["by_league"], shed["10 min"]["by_league"]
    ghent_5_10 = sum(g10.get(k, 0) - g5.get(k, 0) for k in GHENT)
    W = json.load(open(os.path.join(OUT, "norfolk_walk.json")))
    nor = {r["length"]: r for r in by_length["Norfolk's metro"]}
    all52 = {r["length"]: r for r in by_length["52 metros"]}
    q, h = TRIP_LABELS[0], TRIP_LABELS[1]
    out = dict(
        shop=dict(SHOP, parcel="226 Olney Rd", assessor_class=shop.code, year_built=int(shop.year_built),
                  commercial_sf=int(shop.commercial_sf), zone=shop.zone),
        apartments=dict(APARTMENTS, assessor_class=apt.code, year_built=int(apt.year_built),
                        walk_ft=round(float(d[apt.node] + apt.snap))),
        walk_shed=dict(shed, ghent_homes_5_to_10min=ghent_5_10), shops_within_10min=near, trip_length=by_length, ghent_homes_by_walk_to_shop=ghent,
        walks_carried_by_few=W["concentration"]["walking"],
        predictions=[
            dict(claim="Few walkers, and the same ones.",
                 source="Jason's eye; the survey: the top tenth of the metro's adults make "
                        f"{W['concentration']['walking']['walks_by_top_tenth']['value']:.0%} of its walks that "
                        "aren't exercise, the most of the 52 metros, and those who walk make "
                        f"{W['concentration']['walking']['walks_per_walker']['value']:.1f} such walks a week "
                        f"(the middle metro: {W['concentration']['walking']['walks_per_walker']['median']:.1f})",
                 test="Across the sessions, most people who arrive on foot have been seen before; few are new."),
            dict(claim="Two rival predictions for Ghent, five to ten minutes away.",
                 source=f"Across the 52 metros, {all52[q]['walk_share']:.0%} of shop trips of {q} are walked and "
                        f"{all52[h]['walk_share']:.0%} of those of {h}. Norfolk's metro has too few to say: "
                        f"{nor[q]['trips'] + nor[h]['trips']} trips under half a mile from "
                        f"{len(set(T[(T.HH_CBSA == NOR) & (T.TRPMILES <= 0.5)].HOUSEID))} households; one household "
                        f"made {nor[q]['walked_trips_by_one_household']} of the {nor[q]['walked_trips']} walked trips "
                        f"of {q}, and one household carries {nor[h]['weight_of_largest_household']:.0%} of the weight "
                        f"of those of {h}.",
                 test="Distance: people from Ghent's side walk to it often enough to be counted, as a third of "
                      "such trips are walked across the 52 metros. Culture: walkers come from the apartments across "
                      "the street and the downtown blocks within five minutes, and hardly any from Ghent's side, "
                      f"though {ghent_5_10:,} of Ghent's homes are five to ten minutes away, against "
                      f"{shed['5 min']['homes_2020']} homes within five in 2020 and the apartments since."),
            dict(claim="Most arrivals come by car.",
                 source=f"{shed['5 min']['homes_2020']} homes within five minutes in 2020 and one apartment "
                        f"building since; {shed['10 min']['homes_2020']:,} within ten",
                 test="More arrivals by car than on foot at every session."),
        ],
        limits=["One shop, counted for a few hours. A 7-Eleven is about 700 ft's walk away and splits the trade.",
                "No count from before it opened, so this sees who walks to it, not whether it added walkers.",
                "Arrivals by car include passing drivers, who would never walk from anywhere.",
                "OpenStreetMap may miss shops; the assessor sees buildings, not storefronts."],
    )
    with open(os.path.join(OUT, "norfolk_grab_and_go.json"), "w") as f:
        json.dump(out, f, indent=1)
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
