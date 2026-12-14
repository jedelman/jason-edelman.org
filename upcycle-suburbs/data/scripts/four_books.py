"""Norfolk against the four books the city's architects and planners already speak: Jacobs, Alexander, Speck, Gehl.

Jason, 12-13: "Jacobs, Alexander, Speck, and Gehl are common parlance here". Each test below is the author's own
number, read in the book (the README quotes them with pages). This script measures Norfolk today, and the scenario
sketched in norfolk_ten.py (buses every 10 minutes plus infill), against the tests a map can measure:

  1. Jacobs, concentration: dwellings per net residential acre. Census 2020 homes per block, over the residential
     parcels in the block (net of streets, shops and parks). Her bands: six or fewer "can make out well in suburbs",
     10-20 "a kind of semisuburb", 20 and up "in-between" until about 100, 100 "too low" as a rule, about 200 the
     "danger mark". The infill building's own density follows from its rules (its floors, read from the last
     infill_norfolk.py run, on half the lot; five since 12-13), and from how many people share a home.
  2. Jacobs and Speck, short blocks: the long side of each census block with homes (its minimum rotated rectangle).
     Jacobs' short Manhattan blocks run 400-420 ft and her long ones 800; Speck sets Portland's 200 ft against Salt
     Lake City's 600.
  3. Alexander 22, Nine Per Cent Parking: the city's mapped parking areas, by 200 m square (9.9 acres; his "parking
     zones" are no larger than 10 acres), against "more than 9 per cent of the land".
  4. Alexander 60, Accessible Green: OpenStreetMap parks at least 60,000 sq ft and 150 ft across, within 750 ft of
     home.
  5. Alexander 21, Four-Story Limit: "keep the majority of buildings four stories high or less". From the models'
     own rules: the infill building, and the regional five-floor layout's height spread.
  6. Gehl, the walking radius: "400 to 500 meters ... per excursion". People within 450 m of home, against the
     project's 928 m (15-minute) walk.

Limits. Census blocks are not always city blocks (in the suburbs a block can hold a cul-de-sac web), so block length is
an upper bound there. OSM parks miss small ones and carry no rule on public access. Parking polygons are the city's
map, which may miss lots and count garage footprints once. Heights come from the models' rules, not a survey.
"""
import collections, csv, json, os, sys
import numpy as np
import pyproj
import shapely
from shapely.geometry import shape, Polygon
from shapely.ops import transform, unary_union
from scipy.signal import fftconvolve

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import twin
from unsprawl_spectra import disc, wpct, WALK_M

DATA = os.path.join(HERE, "..")
RAW, OUT = os.path.join(DATA, "raw"), os.path.join(DATA, "output")
F = twin.FRAMES["hr"]
ACRE, FT = 4046.856, 0.3048
HOME_PEOPLE = 2.5
INFILL = dict(floors=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "output", "infill_norfolk.json")))["rules"]["floors"],
              cover=0.5, usable=0.85, m2_person=40.0)        # infill_norfolk.py's building, its floors as the last run had them


def km_of(lon, lat):
    return twin.to_km(F, lon, lat)


def grid_xy(shape_):
    ny, nx = shape_
    x = (np.arange(nx) + 0.5) * twin.CELL_KM - twin.W_KM / 2
    y = twin.H_KM / 2 - (np.arange(ny) + 0.5) * twin.CELL_KM
    return np.meshgrid(x, y)


def residential(code):
    try: c = int(float(code))
    except (TypeError, ValueError): return False
    return 501 <= c <= 599 or 401 <= c <= 406 or c == 622


def main():
    st = np.load(os.path.join(OUT, "infill_norfolk_state_f10.npz"))
    nf, res = st["norfolk"], st["residents"].astype(float)
    after = res - st["f10_leave"] + st["f10_new"]
    X, Y = grid_xy(nf.shape)
    out = {"source": "four_books.py", "tests": {}}

    # 6. Gehl's radius against the project's walk
    g = {}
    base = st["on_base"].astype(float)
    for name, pop in (("today", res), ("buses_every_10_minutes_and_infill", after)):
        w = (pop - base) * nf                                              # residents off the bases, as norfolk_ten.py
        g[name] = {f"within_{r}_m": {k: round(v) for k, v in wpct(fftconvolve(pop, disc(r), mode="same")[nf], w[nf]).items()}
                   for r in (450, round(WALK_M))}
    out["tests"]["gehl_walking_radius"] = g

    # 1 and 2. Jacobs: homes per net residential acre, and block length
    hu = {r["GEOID"]: int(r["HU100"]) for r in csv.DictReader(open(os.path.join(RAW, "census_blocks_2020.csv")))}
    blocks = [ft for ft in json.load(open(os.path.join(RAW, "census_blocks_2020.geojson")))["features"]
              if ft["properties"]["GEOID"].startswith("51710") and ft["geometry"]]
    utm = pyproj.Transformer.from_crs(4326, 32618, always_xy=True).transform
    polys = [shape(b["geometry"]).buffer(0) for b in blocks]
    gid = [b["properties"]["GEOID"] for b in blocks]
    tree = shapely.STRtree(polys)
    sp = pyproj.Transformer.from_crs(2284, 4326, always_xy=True)
    acres = collections.Counter()
    for r in csv.DictReader(open(os.path.join(RAW, "norfolk_parcels_joined.csv"))):
        if not residential(r["code"]) or not r["x"] or not r["acres"]: continue
        lon, lat = sp.transform(float(r["x"]), float(r["y"]))
        idx = tree.query(shapely.Point(lon, lat), predicate="within")
        if len(idx): acres[gid[idx[0]]] += float(r["acres"])
    d, w, lost = [], [], 0
    longs, lw = [], []
    for g_, p in zip(gid, polys):
        h = hu.get(g_, 0)
        if h <= 0: continue
        if acres[g_] > 0: d.append(h / acres[g_]); w.append(h)
        else: lost += h
        r = transform(utm, p).minimum_rotated_rectangle
        xs, ys = r.exterior.coords.xy
        sides = [np.hypot(xs[i + 1] - xs[i], ys[i + 1] - ys[i]) for i in range(2)]
        longs.append(max(sides) / FT); lw.append(h)
    d, w, longs, lw = map(np.array, (d, w, longs, lw))
    bands = [(0, 6), (6, 10), (10, 20), (20, 100), (100, 200), (200, 1e9)]
    infill_homes_acre = INFILL["floors"] * INFILL["cover"] * INFILL["usable"] / INFILL["m2_person"] * ACRE / HOME_PEOPLE
    out["tests"]["jacobs_concentration"] = {
        "homes_counted": int(w.sum()), "homes_in_blocks_with_no_residential_parcel": int(lost),
        "homes_per_net_acre_by_home": {k: round(v, 1) for k, v in wpct(d, w).items()},
        "share_of_homes_in_blocks_of": {f"{a}-{b if b < 1e9 else 'up'}": round(float(w[(d > a) & (d <= b)].sum() / w.sum()), 3)
                                        for a, b in bands},
        "infill_building_homes_per_net_acre": round(infill_homes_acre, 1),
        "floors_and_cover_for_100_an_acre": {"at_its_floors_cover": round(100 / infill_homes_acre * INFILL["cover"], 2),
                                             "at_half_cover_floors": round(100 / infill_homes_acre * INFILL["floors"], 1),
                                             "people_a_home_for_100_an_acre_at_its_floors_and_cover": round(infill_homes_acre * HOME_PEOPLE / 100, 2)},
        "infill_building_homes_per_net_acre_by_people_a_home": {str(p): round(infill_homes_acre * HOME_PEOPLE / p, 1)
                                                                for p in (2.5, 2.0, 1.6, 1.0)}}
    out["tests"]["block_length"] = {
        "long_side_ft_by_home": {k: round(v) for k, v in wpct(longs, lw).items()},
        "share_of_homes_on_blocks_up_to": {f"{x}_ft": round(float(lw[longs <= x].sum() / lw.sum()), 3) for x in (200, 420, 600, 800)}}

    # 3. Alexander 22: parking by 200 m square
    land = np.load(os.path.join(RAW, "twin", "grid_hr.npz"))["land"] * nf
    park = np.zeros(nf.shape)
    tokm = lambda lo, la: km_of(np.asarray(lo), np.asarray(la))
    C = twin.CELL_KM
    for ft in json.load(open(os.path.join(RAW, "parking.geojson")))["features"]:
        if not ft["geometry"]: continue
        p = transform(tokm, shape(ft["geometry"]).buffer(0))           # km frame; area in km2
        x0, y0, x1, y1 = p.bounds
        j0, j1 = int((x0 + twin.W_KM / 2) / C), int((x1 + twin.W_KM / 2) / C)
        i0, i1 = int((twin.H_KM / 2 - y1) / C), int((twin.H_KM / 2 - y0) / C)
        for i in range(max(i0, 0), min(i1, nf.shape[0] - 1) + 1):
            for j in range(max(j0, 0), min(j1, nf.shape[1] - 1) + 1):
                if not nf[i, j]: continue
                if i0 == i1 and j0 == j1: a = p.area
                else:
                    bx = j * C - twin.W_KM / 2; by = twin.H_KM / 2 - (i + 1) * C
                    a = p.intersection(shapely.box(bx, by, bx + C, by + C)).area
                park[i, j] += a * 1e6
    ny2, nx2 = nf.shape[0] // 2 * 2, nf.shape[1] // 2 * 2
    agg = lambda a: a[:ny2, :nx2].reshape(ny2 // 2, 2, nx2 // 2, 2).sum(axis=(1, 3))
    L2, P2, R2 = agg(land * 1e4), agg(park), agg(res * nf)
    ok = L2 >= 0.5 * 4e4
    share = np.where(ok, P2 / np.maximum(L2, 1), 0)
    out["tests"]["alexander_22_nine_per_cent_parking"] = {
        "parking_share_of_norfolk_land": round(float(park.sum() / (land.sum() * 1e4)), 4),
        "parking_acres": round(float(park.sum() / ACRE)),
        "ten_acre_squares": int(ok.sum()),
        "share_of_squares_over_9_per_cent": round(float((share[ok] > 0.09).mean()), 3),
        "share_of_residents_in_squares_over_9_per_cent": round(float(R2[ok & (share > 0.09)].sum() / R2[ok].sum()), 3),
        "squares_over_100_per_cent_overlapping_polygons": int((share[ok] > 1).sum())}

    # 4. Alexander 60: green of 60,000 sq ft and 150 ft across within 750 ft
    # the city's park parcels (assessor class 615), joined where they touch; the golf course and the paid garden out
    parks = {r["gpin"] for r in csv.DictReader(open(os.path.join(RAW, "norfolk_parcels_joined.csv")))
             if r["code"] in ("615", "615.0") and not any(x in r["legal"] for x in ("Lake Wright", "Botan"))}
    pp = [shape(ft["geometry"]).buffer(0) for ft in json.load(open(os.path.join(RAW, "parcels.geojson")))["features"]
          if ft["geometry"] and ft["properties"].get("GPIN") in parks]
    greens, small = [], 0
    for part in getattr(unary_union(pp), "geoms", [unary_union(pp)]):
        pm = transform(utm, part)
        r = pm.minimum_rotated_rectangle
        xs, ys = r.exterior.coords.xy
        if pm.area < 60000 * FT * FT or min(np.hypot(xs[i + 1] - xs[i], ys[i + 1] - ys[i]) for i in range(2)) < 150 * FT:
            small += 1; continue
        greens.append(transform(tokm, part))
    reach = unary_union(greens).buffer(750 * FT / 1000)
    inside = shapely.contains_xy(reach, X, Y)
    out["tests"]["alexander_60_accessible_green"] = {
        "greens_counted": len(greens), "park_pieces_too_small": small, "park_parcels": len(pp),
        "share_of_residents_within_750_ft": {"today": round(float((res * nf * inside).sum() / (res * nf).sum()), 3),
                                             "buses_every_10_minutes_and_infill": round(float((after * nf * inside).sum() / (after * nf).sum()), 3)},
        "pocket_park_sq_ft": round(0.25 * ACRE / (FT * FT)), "alexander_minimum_sq_ft": 60000}

    # 5. Alexander 21: four stories, from the models' rules
    five = json.load(open(os.path.join(OUT, "unsprawl_five.json")))["stats"]["heights"]
    out["tests"]["alexander_21_four_story_limit"] = {
        "infill_building_floors": INFILL["floors"],
        "regional_five_floor_layout": {"squares_of_four_floors_or_fewer": five["squares_of"]["four_or_fewer"],
                                       "residents_in_squares_of_four_or_fewer": five["residents_in_squares_of"]["four_or_fewer"]}}

    json.dump(out, open(os.path.join(OUT, "four_books.json"), "w"), indent=1)
    print(json.dumps(out["tests"], indent=1))


if __name__ == "__main__":
    main()
