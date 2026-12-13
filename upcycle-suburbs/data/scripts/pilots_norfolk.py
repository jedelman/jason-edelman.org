"""Neighbourhood pilots: how close each of Norfolk's civic leagues is to passing the car-free test on its own.

Jason, 12-12: "I'm thinking that we can pilot this at the neighborhood scale - car free Ghent, West Ghent, Downtown, etc."

The car-free test is infill_norfolk.py's: a grocery and a pharmacy within 20 minutes, a clinic within 45, a library
and a place of worship within 30, 25,000 jobs within 45, the region within 60, and a park within a ten-minute walk,
door to door on foot and by bus. This reads the per-square results that infill_norfolk.py saves (SQUARES=...) and
lays them on the civic leagues, weighting each 100 m square by the people who live on it (off the bases). Four steps,
each adding to the one before:

  today            today's buses
  buses            every route at least every 10 minutes (the scenario's frequency), nothing else changed
  nobody moves     plus the shops today's density keeps open, a library branch and pocket parks
  infill           plus homes on parking and vacant lots, five floors, for the people still short (the scenario)

Inputs: output/infill_squares.npz (main run: today's buses), output/infill_squares_sweep.npz (key f10),
output/infill_norfolk_state_f10.npz (residents, lots, newcomers and leavers on the 100 m grid), and the civic league
polygons in raw/civic_leagues.geojson, laid on every 100 m square by its centre (infill_norfolk.py's own league grid
covers only squares with lots, so it is not used here). Cars today: raw/acs_b25044_bg.csv (ACS 2019-2023 5-year,
households by tenure and vehicles available) on raw/census_block_groups.geojson, each block group's households shared
among leagues by the share of its area inside each.

Limits: a neighbourhood pilot would run frequent buses on its own routes, not the whole city's, and its people's trips
leave the neighbourhood; this scores the whole-city frequency, so it is an upper bound for a pilot. A league's people
pass or fail with the square they live on (400 m squares are the unit the trips are timed from). Civic leagues are
volunteer associations; their bounds are the city's map of them, not planning districts.
"""
import collections, json, os, sys
import numpy as np
import shapely
from shapely.geometry import shape
from shapely.ops import transform

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import infill_norfolk as IN                                   # noqa: E402

OUT = IN.OUT
ACRE = IN.ACRE
NEEDS = ("grocery", "pharmacy", "clinic", "library", "worship", "travel", "work")
PILOTS = {"Ghent": ["Ghent Neighborhood League", "Ghent Square Community Association"],
          "West Ghent": ["West Ghent"],
          "Downtown": ["Downtown Norfolk Civic League", "Freemason Street Area Association"]}


def main():
    H, nf, *_ = IN.setup()
    f, X, Y = H["f"], H["X"], H["Y"]
    L = json.load(open(os.path.join(IN.RAW, "civic_leagues.geojson")))["features"]
    lnames, polys = [], []
    for ft in L:
        nm = (ft["properties"].get("LEAGUE") or "").strip()
        nm = "(no civic league)" if not nm or nm.lower() == "no civic league" else nm
        g = transform(lambda lo, la, z=None: IN.twin.to_km(f, np.asarray(lo), np.asarray(la)), shape(ft["geometry"]))
        lnames.append(nm); polys.append(g)
    names = sorted(set(lnames))
    lgrid = np.full(X.shape, -1)
    for nm, g in zip(lnames, polys):
        lgrid[shapely.contains_xy(g, X, Y)] = names.index(nm)
    lnames = names
    # households and cars by league, from block groups shared by area
    bgs = {ft["properties"]["GEOID"]: transform(lambda lo, la, z=None: IN.twin.to_km(f, np.asarray(lo), np.asarray(la)), shape(ft["geometry"]))
           for ft in json.load(open(os.path.join(IN.RAW, "census_block_groups.geojson")))["features"]}
    acs = {}
    import csv
    for r in csv.DictReader(open(os.path.join(IN.RAW, "acs_b25044_bg.csv"))):
        e = lambda i: float(r[f"B25044_E{i:03d}"])
        acs[r["GEO_ID"][-12:]] = {"households": e(1), "renters": e(9), "no_car": e(3) + e(10),
                                  "cars": sum(k * (e(3 + k) + e(10 + k)) for k in range(1, 6))}
    league_union = collections.defaultdict(list)
    for nm, g in zip(names_raw := [((ft["properties"].get("LEAGUE") or "").strip() or "(no civic league)") for ft in L], polys):
        league_union["(no civic league)" if nm.lower() == "no civic league" else nm].append(g)
    cars = {}
    for nm, gs in league_union.items():
        u = shapely.unary_union(gs)
        tot = collections.Counter()
        for gid, bg in bgs.items():
            if gid not in acs or not bg.intersects(u) or bg.area <= 0:
                continue
            sh = bg.intersection(u).area / bg.area
            for k, v in acs[gid].items():
                tot[k] += v * sh
        cars[nm] = tot
    st = np.load(os.path.join(OUT, "infill_norfolk_state_f10.npz"))
    res_g, mil_g, lots = st["residents"].astype(float), st["on_base"].astype(float), st["lots_m2"].astype(float)
    new_g, leave_g = st["f10_new"].astype(float), st["f10_leave"].astype(float)
    ny, nx = res_g.shape
    agg = IN.AGG
    cell_of_sq = (np.arange(ny)[:, None] // agg) * (nx // agg) + (np.arange(nx)[None, :] // agg)
    A = np.load(os.path.join(OUT, "infill_squares.npz"))
    B = np.load(os.path.join(OUT, "infill_squares_sweep.npz"))
    floors = int(B["floors"])

    def to_grid(z, key, name, denom="residents"):
        """A per-square share (passing people over people, or a flag when denom is None) spread onto the 100 m grid."""
        I = z[f"{key}__square"]
        num = z[f"{key}__{name}"].astype(float)
        if denom is None:
            share = num
        else:
            den = z[f"{key}__{denom}"].astype(float)
            share = np.divide(num, den, out=np.zeros(len(I)), where=den > 0)
        full = np.full((ny // agg) * (nx // agg), np.nan)
        full[I] = share
        g = full[cell_of_sq]
        return g                                              # NaN where the square was not timed

    steps = {"today": to_grid(A, "today", "today_passing_off"),
             "buses": to_grid(B, "f10", "today_passing_off"),
             "nobody_moves": to_grid(B, "f10", "nobody_moves_shops_and_parks_come_to_them_passing_off")}
    short_of = {k: 1 - np.nan_to_num(to_grid(B, "f10", f"need_{k}", None), nan=1.0) for k in NEEDS}
    short_of["park"] = 1 - np.nan_to_num(to_grid(B, "f10", "park_today", None), nan=1.0)
    norfolk_res = float((res_g * nf).sum())
    in_leagues = float((res_g * nf * (lgrid >= 0)).sum())

    rows = {}
    for li, name in enumerate(lnames):
        m = nf & (lgrid == li)
        r = float((res_g * m).sum())
        if r < 200:
            continue
        timed = m & ~np.isnan(steps["today"])
        rt = float((res_g * timed).sum())
        row = {"residents_off_the_base": round(r), "residents_timed": round(rt)}
        for s, g in steps.items():
            row[f"pass_{s}"] = round(float((res_g * timed * np.nan_to_num(g)).sum()) / rt, 3) if rt else None
        row["short_with_buses_every_10_minutes_by_need"] = {k: round(float((res_g * timed * v).sum())) for k, v in short_of.items()}
        row["lots_acres"] = round(float((lots * m).sum()) / ACRE, 1)
        row["room_on_lots_people"] = round(float((lots * m).sum()) * IN.PEOPLE_M2)
        row["scenario_newcomers"] = round(float((new_g * m).sum()))
        row["scenario_leaving"] = round(float((leave_g * m).sum()))
        c = cars.get(name, {})
        if c.get("households"):
            row["cars_today"] = {"households": round(c["households"]), "share_with_no_car": round(c["no_car"] / c["households"], 3),
                                 "cars_a_household": round(c["cars"] / c["households"], 2), "share_renting": round(c["renters"] / c["households"], 3)}
        rows[name] = row

    def combine(names):
        rs = [rows[n] for n in names if n in rows]
        rt = sum(x["residents_timed"] for x in rs)
        out = {"leagues": [n for n in names if n in rows], "residents_off_the_base": sum(x["residents_off_the_base"] for x in rs),
               "residents_timed": rt}
        for s in steps:
            out[f"pass_{s}"] = round(sum(x[f"pass_{s}"] * x["residents_timed"] for x in rs) / rt, 3) if rt else None
        out["short_with_buses_every_10_minutes_by_need"] = {k: sum(x["short_with_buses_every_10_minutes_by_need"][k] for x in rs)
                                                            for k in list(short_of)}
        for k in ("lots_acres", "room_on_lots_people", "scenario_newcomers", "scenario_leaving"):
            out[k] = round(sum(x[k] for x in rs), 1)
        cs = [cars[n] for n in names if n in cars]
        hh = sum(c["households"] for c in cs)
        if hh:
            out["cars_today"] = {"households": round(hh), "share_with_no_car": round(sum(c["no_car"] for c in cs) / hh, 3),
                                 "cars_a_household": round(sum(c["cars"] for c in cs) / hh, 2),
                                 "share_renting": round(sum(c["renters"] for c in cs) / hh, 3)}
        return out

    pilots = {p: combine(n) for p, n in PILOTS.items()}
    ranked = sorted(rows.items(), key=lambda kv: (-(kv[1]["pass_nobody_moves"] or 0), -kv[1]["residents_off_the_base"]))
    print(f"residents off the base {norfolk_res:,.0f}, inside a league polygon {in_leagues:,.0f}")
    ready = [(n, r) for n, r in ranked if (r["pass_nobody_moves"] or 0) >= 0.95]
    city = {s: round(sum(r[f"pass_{s}"] * r["residents_timed"] for r in rows.values()) / sum(r["residents_timed"] for r in rows.values()), 3)
            for s in steps}
    out = {"what": "Neighbourhood pilots: the car-free test by civic league, at four steps (today's buses; every route every 10 minutes; "
                   "plus the shops today's density keeps, a library branch and pocket parks; plus infill). Not a forecast.",
           "floors": floors, "pilots": pilots, "leagues": dict(ranked),
           "leagues_passing_95_per_cent_with_buses_and_nobody_moving": {"count": len(ready),
                                                                        "residents": sum(r["residents_off_the_base"] for _, r in ready),
                                                                        "names": [n for n, _ in ready]},
           "norfolk_in_leagues": city,
           "norfolk_cars_today": (lambda t: {"households": round(t["households"]), "share_with_no_car": round(t["no_car"] / t["households"], 3),
                                             "cars_a_household": round(t["cars"] / t["households"], 2)})(
               {k: sum(v[k] for v in acs.values()) for k in ("households", "no_car", "cars")}), "residents_off_the_base_in_norfolk": round(norfolk_res),
           "of_them_inside_a_league_polygon": round(in_leagues),
           "limits": ["Scores the whole city's frequency; a pilot running frequent buses on its own routes only would do no better and "
                      "may do worse.", "People pass or fail with their 400 m square.", "Civic league bounds are the city's map of "
                      "volunteer associations.", "Bases left out; 'No Civic League' areas are listed under that name."]}
    json.dump(out, open(os.path.join(OUT, "pilots_norfolk.json"), "w"), indent=1)
    for p, v in pilots.items():
        print(p, json.dumps(v))
    print("city", city)
    print(f"{len(ready)} leagues pass >=95% with buses and nobody moving, {out['leagues_passing_95_per_cent_with_buses_and_nobody_moving']['residents']:,} residents")
    print(f"{'league':42s} {'res':>7s} {'today':>6s} {'buses':>6s} {'nobody':>6s} {'lots ac':>8s} {'new':>6s}")
    for n, r in [x for x in ranked if x[1]["pass_today"] is not None][:45]:
        print(f"{n[:42]:42s} {r['residents_off_the_base']:7,d} {r['pass_today']:6.1%} {r['pass_buses']:6.1%} {r['pass_nobody_moves']:6.1%} "
              f"{r['lots_acres']:8.1f} {r['scenario_newcomers']:6,d}")


if __name__ == "__main__":
    main()
