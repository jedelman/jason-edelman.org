"""Norfolk alone: what the infill path leaves behind, on the ground (scripts/infill_norfolk.py, its last step).

The infill model moves residents onto parking and vacant lots where the car-free test can pass. It moves no workplace,
shop, school or base, and it draws no demolition. This counts what stands on the blocks the residents leave, so the
city's books (scripts/infill_norfolk_books.py) can ask what a smaller serviced footprint saves and what it costs.

A block is the model's 400 m cell. For each bus service (today's, and every route every 15 minutes), Norfolk's squares
are one of three kinds:

  in play   the block is where the test passes at the last step; its residents stay and newcomers arrive
  left      the block had residents (off the base) and is not in play; every one of them moves
  other     the rest: the bases, the port, industry, water, parks, and blocks with no home and no lot

Counted on each kind:

  streets   centreline miles by the City's street class (raw/streets.geojson, field VDOT). The layer has no key. We
            read VDOT 6 as local streets, 3 to 5 as arterials and collectors, 1 and 2 as freeways, and 7 to 10 as
            private streets, unbuilt streets, base roads and alleys, from the street names in each class. A local
            street is counted as two moving lanes, as the README's street-aid arithmetic does.
  surfaces  the City's curb-to-curb road pavement, parking lots, driveways, sidewalks and roofs on a 5 m raster, in the
            order scripts/unsprawl_ledger.py draws them (a building wins, then road, parking, driveway, sidewalk). Road
            pavement within 20 m of an arterial or freeway centreline is the arterial's; the rest is local street.
            Roofs take the assessor's use of the parcel under the building's centre: homes or anything else.
  sewers    the City's gravity mains (raw/sewer_gravity.geojson, ownership CON), by drawn length.
  homes     the assessor's residential parcels, at the parcel's centre: how many, assessed value, land value and
            taxable value (raw/norfolk_parcels_joined.csv, one value per account). Everything else on the block is
            counted apart, because it stays.
  jobs      LODES jobs on the block (the model's jobs grid). They stay.
  stations  fire stations and police stations on OpenStreetMap (raw/twin/osm/svc_hr.json), by the kind of block they
            stand on; residents within 1.5 road miles of a fire station (1.5 miles / 1.3 in a straight line, the rule
            scripts/unsprawl_spectra.py uses), today and after; and the fewest stations that would put 99% of
            residents within that reach, on a 300 m lattice of lived-in squares (the same greedy cover).
  schools   schools on OpenStreetMap: residents within a mile's walk (a mile / 1.3 in a straight line), today and after.
  the sea   residents who leave ground below the 2100 dry line, and residents who stay on it.

    python3 data/scripts/infill_norfolk.py score      # writes output/infill_norfolk_state.npz
    python3 data/scripts/infill_norfolk_city.py       # about two minutes; writes output/infill_norfolk_city.json
"""
import csv
import json
import os
import sys

import numpy as np
import shapely
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy.spatial import cKDTree
from shapely.geometry import shape

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import infill_norfolk as IN
import twin
import unsprawl as U
from unsprawl_ledger import HOMES, HOME_CODES
from unsprawl_spectra import greedy_cover

RAW, OUT = IN.RAW, IN.OUT
ACRE, AGG = IN.ACRE, IN.AGG
PX = 0.005                                                  # 5 m, in km
C = twin.CELL_KM
MILE_KM = 1.609344
FIRE_KM = 1.5 * MILE_KM / 1.3                               # 1.5 road miles, as a straight line
SCHOOL_KM = 1.0 * MILE_KM / 1.3                             # a mile's walk
ART_BUFFER_KM = 0.020
LOCAL_LANES = 2
STREET_CLASS = {1: "freeway", 2: "freeway", 3: "arterial or collector", 4: "arterial or collector",
                5: "arterial or collector", 6: "local", 7: "private, unbuilt, base or alley",
                8: "private, unbuilt, base or alley", 9: "private, unbuilt, base or alley",
                10: "private, unbuilt, base or alley"}
SURF = ["sidewalk", "driveway", "parking lot", "local street", "arterial", "roof of a home", "other roof"]
SERVICES = ("todays_buses", "every_15_minutes")


def geoms(layer, f, keep=lambda p: True):
    for ft in json.load(open(os.path.join(RAW, layer + ".geojson")))["features"]:
        if ft["geometry"] and keep(ft["properties"]):
            yield ft, shapely.transform(shape(ft["geometry"]), lambda a: np.c_[twin.to_km(f, a[:, 0], a[:, 1])])


def line_grid(lines, shape_):
    """Length of each line, in km, on the squares it crosses (cut every 10 m, each piece to its midpoint's square)."""
    g = np.zeros(shape_)
    for ln in lines:
        for part in shapely.get_parts(ln):
            xy = shapely.get_coordinates(shapely.segmentize(part, 0.01))
            if len(xy) < 2:
                continue
            mid = (xy[1:] + xy[:-1]) / 2
            d = np.hypot(*(xy[1:] - xy[:-1]).T)
            cx, cy = twin.cell_of(mid[:, 0], mid[:, 1])
            ok = (cx >= 0) & (cx < shape_[1]) & (cy >= 0) & (cy < shape_[0])
            np.add.at(g, (cy[ok], cx[ok]), d[ok])
    return g


def expand(b):
    return np.kron(b, np.ones((AGG, AGG), dtype=b.dtype))


def main():
    Z = np.load(os.path.join(OUT, "infill_norfolk_state.npz"))
    H, _ = U.load_all()
    f, X, Y, J = H["f"], H["X"], H["Y"], H["J"]
    elev = np.nan_to_num(H["elev"], nan=-9)
    nf, res, mil = Z["norfolk"], Z["residents"].astype(float), Z["on_base"].astype(float)
    ny, nx = nf.shape
    sq = lambda x, y: tuple(a.clip(0, n - 1) for a, n in zip(twin.cell_of(np.atleast_1d(x), np.atleast_1d(y))[::-1], (ny, nx)))

    # ---- the City's layers on the model's squares
    street_cls, street_len = {}, {}
    arterials = []
    for ft, g in geoms("streets", f):
        k = STREET_CLASS.get(ft["properties"].get("VDOT"), "private, unbuilt, base or alley")
        street_cls.setdefault(k, []).append(g)
        if k in ("freeway", "arterial or collector"):
            arterials.append(g.buffer(ART_BUFFER_KM))
    for k, v in street_cls.items():
        street_len[k] = line_grid(v, (ny, nx)) / MILE_KM                      # miles on each square
    sewer = line_grid((g for _, g in geoms("sewer_gravity", f, lambda p: p.get("ownership") == "CON")), (ny, nx)) * 3280.84
    print("streets and sewers placed", flush=True)

    # parcels: residential or not, values once per account
    roll = {}
    with open(os.path.join(RAW, "norfolk_parcels_joined.csv"), newline="") as fh:
        for r in csv.DictReader(fh):
            roll[r["gpin"]] = r
    fl = lambda r, k: float(r[k] or 0)
    is_home = lambda r: r["use"] in HOMES or str(r["code"]).split(".")[0] in HOME_CODES
    par, par_home = [], []
    P = {k: np.zeros((ny, nx)) for k in ("home_parcels", "home_value", "home_land", "home_taxable", "home_sf",
                                         "other_parcels", "other_value", "other_taxable")}
    seen = set()
    for ft, g in geoms("parcels", f):
        r = roll.get(str(ft["properties"].get("GPIN")))
        if not r:
            continue
        g = g.buffer(0)
        par.append(g); par_home.append(is_home(r))
        if r["gpin"] in seen or not r["value"]:
            continue
        seen.add(r["gpin"])
        c = g.representative_point()
        j, i = sq(c.x, c.y)
        j, i = j[0], i[0]
        if is_home(r):
            P["home_parcels"][j, i] += 1; P["home_value"][j, i] += fl(r, "value"); P["home_land"][j, i] += fl(r, "land_value")
            P["home_taxable"][j, i] += fl(r, "taxable_value"); P["home_sf"][j, i] += fl(r, "living_sf")
        else:
            P["other_parcels"][j, i] += 1; P["other_value"][j, i] += fl(r, "value"); P["other_taxable"][j, i] += fl(r, "taxable_value")
    tree = shapely.STRtree(par)
    print("parcels placed", flush=True)

    # the 5 m raster over Norfolk's squares
    rows, cols = np.nonzero(nf)
    i0, i1, j0, j1 = rows.min(), rows.max() + 1, cols.min(), cols.max() + 1
    k = int(round(C / PX))
    Hh, Ww = (i1 - i0) * k, (j1 - j0) * k
    tr = from_origin(-twin.W_KM / 2 + j0 * C, twin.H_KM / 2 - i0 * C, PX, PX)
    R = np.zeros((Hh, Ww), np.uint8)
    for layer, code in (("sidewalk_areas", 1), ("driveways", 2), ("parking", 3), ("pavement", 4)):
        rasterize(((g.buffer(0), code) for _, g in geoms(layer, f)), out=R, transform=tr)
    art = rasterize(((g, 1) for g in arterials), out_shape=(Hh, Ww), transform=tr, dtype=np.uint8)
    R[(R == 4) & (art == 1)] = 5
    bld = []
    for _, g in geoms("buildings", f):
        g = g.buffer(0)
        hit = tree.query(g.centroid, predicate="within")
        bld.append((g, 6 if len(hit) and par_home[hit[0]] else 7))
    rasterize(bld, out=R, transform=tr)
    surf = {}
    for n, name in enumerate(SURF, 1):
        g = np.zeros((ny, nx))
        g[i0:i1, j0:j1] = (R == n).reshape(i1 - i0, k, j1 - j0, k).sum((1, 3)) * (PX * 1000) ** 2    # m2 on each square
        surf[name] = g
    del R, art
    print("surfaces drawn", flush=True)

    # stations and schools
    E = json.load(open(os.path.join(RAW, "twin", "osm", "svc_hr.json")))["elements"]
    pts = {}
    for e in E:
        a = e.get("tags", {}).get("amenity")
        if a in ("fire_station", "police", "school"):
            lat, lon = (e["lat"], e["lon"]) if "lat" in e else (e["center"]["lat"], e["center"]["lon"])
            x, y = twin.to_km(f, lon, lat)
            if abs(x) < twin.W_KM / 2 and abs(y) < twin.H_KM / 2 and nf[sq(x, y)][0]:
                pts.setdefault(a, []).append((x, y))
    pts = {a: np.array(v) for a, v in pts.items()}

    def within(pop, xy, r):
        m = pop > 0
        if not len(xy):
            return 0.0
        d, _ = cKDTree(xy).query(np.c_[X[m], Y[m]])
        return float((pop[m] * (d <= r)).sum() / pop[m].sum())

    resb = IN.blocks(res)
    out = {"what": "Norfolk alone: what stands on the blocks the infill path's residents leave.",
           "rules": {"fire_reach_km_straight_line": FIRE_KM, "school_walk_km_straight_line": SCHOOL_KM,
                     "arterial_buffer_m": ART_BUFFER_KM * 1000, "lanes_on_a_local_street": LOCAL_LANES,
                     "street_class_by_VDOT_field": {str(a): b for a, b in STREET_CLASS.items()}},
           "norfolk": {"squares": int(nf.sum()), "residents_off_the_base": float(res[nf].sum()), "on_the_base": float(mil[nf].sum()),
                       "jobs": float(J[nf].sum()),
                       "street_miles": {a: float(g[nf].sum()) for a, g in street_len.items()},
                       "local_lane_miles": float(street_len["local"][nf].sum()) * LOCAL_LANES,
                       "city_gravity_sewer_feet": float(sewer[nf].sum()),
                       "surfaces_acres": {a: float(g[nf].sum()) / ACRE for a, g in surf.items()},
                       "home_parcels": float(P["home_parcels"][nf].sum()), "home_value": float(P["home_value"][nf].sum()),
                       "home_taxable": float(P["home_taxable"][nf].sum()),
                       "all_taxable": float((P["home_taxable"] + P["other_taxable"])[nf].sum()),
                       "fire_stations": int(len(pts.get("fire_station", []))), "police_stations": int(len(pts.get("police", []))),
                       "schools": int(len(pts.get("school", [])))}}
    today = res + mil
    for s in SERVICES:
        play = nf & Z[f"{s}_in_play"]
        left = nf & Z[f"{s}_timed"] & ~Z[f"{s}_in_play"] & (expand(resb) > 0)
        other = nf & ~play & ~left
        after = res - Z[f"{s}_leave"] + Z[f"{s}_new"] + mil
        assert abs(Z[f"{s}_leave"][left].sum() - Z[f"{s}_leave"].sum()) < 1, "leavers outside the blocks left"
        jb = IN.blocks(np.where(nf, J, 0.0))
        quiet = left & (expand(jb) < 10)                       # left blocks with fewer than ten jobs
        kinds = {"in play": play, "left": left, "left, fewer than ten jobs on the block": quiet, "other": other}
        o = {}
        for name, m in kinds.items():
            o[name] = {"squares": int(m.sum()), "acres": float(m.sum()) * 1e4 / ACRE,
                       "residents_today_off_the_base": float(res[m].sum()), "residents_after": float((after - mil)[m].sum()),
                       "on_the_base": float(mil[m].sum()), "jobs": float(J[m].sum()),
                       "street_miles": {a: float(g[m].sum()) for a, g in street_len.items()},
                       "local_lane_miles": float(street_len["local"][m].sum()) * LOCAL_LANES,
                       "city_gravity_sewer_feet": float(sewer[m].sum()),
                       "surfaces_acres": {a: float(g[m].sum()) / ACRE for a, g in surf.items()},
                       "home_parcels": float(P["home_parcels"][m].sum()), "home_value": float(P["home_value"][m].sum()),
                       "home_land_value": float(P["home_land"][m].sum()), "home_taxable": float(P["home_taxable"][m].sum()),
                       "home_living_sf": float(P["home_sf"][m].sum()),
                       "other_parcels": float(P["other_parcels"][m].sum()), "other_value": float(P["other_value"][m].sum()),
                       "other_taxable": float(P["other_taxable"][m].sum())}
        st = {}
        for a in ("fire_station", "police", "school"):
            xy = pts.get(a, np.zeros((0, 2)))
            jj, ii = sq(xy[:, 0], xy[:, 1]) if len(xy) else (np.zeros(0, int), np.zeros(0, int))
            st[a] = {"in play": int(play[jj, ii].sum()), "left": int(left[jj, ii].sum()), "other": int(other[jj, ii].sum())}
        fxy = pts.get("fire_station", np.zeros((0, 2)))
        jj, ii = sq(fxy[:, 0], fxy[:, 1])
        keep = ~left[jj, ii]
        sxy = pts.get("school", np.zeros((0, 2)))
        low = elev < U.DRY_M
        reach0 = within(np.where(nf, today, 0), fxy, FIRE_KM)
        o["stations"] = {
            "where_they_stand": st,
            "residents_within_reach_of_a_fire_station": {"today": within(np.where(nf, today, 0), fxy, FIRE_KM),
                                                         "after": within(np.where(nf, after, 0), fxy, FIRE_KM),
                                                         "after_without_the_stations_on_blocks_left": within(np.where(nf, after, 0), fxy[keep], FIRE_KM)},
            "fewest_stations_for_99_in_100": {"today": greedy_cover(np.where(nf, today, 0), X, Y, FIRE_KM, 0.99),
                                              "after": greedy_cover(np.where(nf, after, 0), X, Y, FIRE_KM, 0.99)},
            "fewest_stations_for_the_reach_todays_stations_give": {"today": greedy_cover(np.where(nf, today, 0), X, Y, FIRE_KM, reach0),
                                                                   "after": greedy_cover(np.where(nf, after, 0), X, Y, FIRE_KM, reach0)},
            "lived_in_squares": {"today": int((nf & (today > 0)).sum()), "after": int((nf & (after > 0)).sum())},
            "residents_within_a_miles_walk_of_a_school": {"today": within(np.where(nf, today, 0), sxy, SCHOOL_KM),
                                                          "after": within(np.where(nf, after, 0), sxy, SCHOOL_KM)}}
        o["the_sea"] = {"residents_below_the_2100_line_today": float(today[nf & low].sum()),
                        "of_them_leaving": float(Z[f"{s}_leave"][nf & low].sum()),
                        "after": float(after[nf & low].sum())}
        out[s] = o
    json.dump(out, open(os.path.join(OUT, "infill_norfolk_city.json"), "w"), indent=1)

    n = out["norfolk"]
    print(f"Norfolk: local streets {n['street_miles']['local']:.0f} mi = {n['local_lane_miles']:.0f} lane-miles; arterials "
          f"{n['street_miles']['arterial or collector']:.0f} mi; city sewer {n['city_gravity_sewer_feet'] / 5280:.0f} mi; taxable "
          f"${n['all_taxable'] / 1e9:.2f}B; fire stations {n['fire_stations']}, police {n['police_stations']}, schools {n['schools']}")
    print("   surfaces, acres:", {a: round(v) for a, v in n["surfaces_acres"].items()}, "| jobs", round(n["jobs"]),
          "| home parcels", round(n["home_parcels"]), f"taxable ${n['home_taxable'] / 1e9:.2f}B")
    for s in SERVICES:
        L, Q = out[s]["left"], out[s]["left, fewer than ten jobs on the block"]
        print(f"\n{s}: blocks left {L['acres']:,.0f} acres, {L['residents_today_off_the_base']:,.0f} residents, {L['jobs']:,.0f} jobs stay")
        print(f"   local streets {L['street_miles']['local']:.0f} mi ({L['local_lane_miles']:.0f} lane-miles; {Q['local_lane_miles']:.0f} on blocks with "
              f"under ten jobs); arterials {L['street_miles']['arterial or collector']:.0f} mi; city sewer {L['city_gravity_sewer_feet'] / 5280:.0f} mi")
        print("   surfaces, acres:", {a: round(v) for a, v in L["surfaces_acres"].items()})
        print(f"   homes: {L['home_parcels']:,.0f} parcels, assessed ${L['home_value'] / 1e9:.2f}B (land ${L['home_land_value'] / 1e9:.2f}B), taxable "
              f"${L['home_taxable'] / 1e9:.2f}B; other parcels {L['other_parcels']:,.0f}, taxable ${L['other_taxable'] / 1e9:.2f}B")
        print("   stations:", json.dumps(out[s]["stations"]))
        print("   the sea:", {a: round(v) for a, v in out[s]["the_sea"].items()})


if __name__ == "__main__":
    main()
