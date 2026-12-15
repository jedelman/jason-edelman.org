"""Ghent: the curbs, the cars, and what walking there is like.

Jason, 12-13: "And eliminate street parking. Ghent-streets has info on the geometry - walkability here is technically
achieved but the quality is quite low".

Ghent is the pilot's two civic leagues, as ghent_buses.py has it. The City's layers (data/raw: street centrelines with
class, speed limit and one-way code; curb-to-curb pavement; driveways; sidewalk centrelines and sidewalk areas;
parking lots), measured along every street inside the leagues (within 10 m of their edge). Trees and streetlights are
street-smarts' Ghent survey (the City Tree Inventory and Dominion's streetlights), which covers the Ghent Neighborhood
League and a 400 ft ring, so those two are read only where the survey reaches.

  cuts         across each street every 10 m, from 12 m in from each end: curb-to-curb width (the cut's piece of the
               pavement layer), a sidewalk on each side (a sidewalk centreline within 15 m) and its width (the cut's piece
               of the sidewalk area it crosses). A divided road's carriageway (ONEWAY 2) has one outer side, searched to
               25 m
  per street   speed limit; driveways within 15 m of the centreline, and the curb each takes (its extent along the
               street); city trees within 12 m and streetlights within 15 m, per 100 m
  curb parking our rule, because the City's data doesn't map parking: a residential street parks both sides at 26 ft
               (7.9 m) curb to curb or more, one side from 20 ft (6.1 m), none narrower; a two-way collector or
               arterial both sides from 36 ft (11 m), one side from 29 ft (8.8 m); a divided road, none. A space is
               20 ft (6.1 m) of curb; 20 ft is kept clear at each end of a street; driveways take their own width
  off-street   the City's parking-lot polygons at 30 m^2 a space (ours, stall and aisle), split by whether the lot is on
               a home's parcel (the survey's parcels); driveways at one to two cars each (ours)
  the cars     the pilot's households and cars (ACS 2019-2023): by housing-unit share from ghent_income{tag}.json where
               it exists (the League, since 12-15), else by area share (pilots_norfolk.py)

Run from data/: python3 scripts/ghent_curbs.py
"""
import collections, json, math, os, sys
import numpy as np
import shapely
from shapely.geometry import shape, LineString, Point, Polygon
from shapely.ops import unary_union, transform

DATA = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(DATA, "output"); RAW = os.path.join(DATA, "raw")
sys.path.insert(0, os.path.join(DATA, "scripts"))
import ghent_buses as GB  # noqa: E402
SURVEY = "/home/user/street-smarts/data/ghent"

FT = 0.3048
STEP, END, REACH, SIDE, SIDE_DIV = 10.0, 12.0, 25.0, 15.0, 25.0
SPACE, CLEAR = 6.1, 6.1
LOT_M2 = 30.0
RES_BOTH, RES_ONE = 26 * FT, 20 * FT
ART_BOTH, ART_ONE = 36 * FT, 29 * FT


def main():
    blocks, poly_ll = GB.ghent_blocks()
    lat0, lon0 = poly_ll.centroid.y, poly_ll.centroid.x
    kx, ky = 111320 * math.cos(math.radians(lat0)), 110540
    to_m = lambda g: transform(lambda x, y, z=None: ((np.asarray(x) - lon0) * kx, (np.asarray(y) - lat0) * ky), g)
    area = to_m(poly_ll)
    near = area.buffer(10)
    def load(name, clip=near):
        out = []
        for f in json.load(open(os.path.join(RAW, f"{name}.geojson")))["features"]:
            if not f["geometry"]: continue
            g = to_m(shape(f["geometry"]))
            if g.intersects(clip.buffer(60)): out.append((g, f["properties"]))
        return out
    streets = load("streets"); pave = unary_union([g.buffer(0) for g, _ in load("pavement")])
    drives = [g for g, _ in load("driveways")]; walks = [g for g, _ in load("sidewalks")]
    wareas = [g.buffer(0) for g, _ in load("sidewalk_areas")]; lots = [g.buffer(0) for g, _ in load("parking")]
    dtree, wtree, atree = shapely.STRtree(drives), shapely.STRtree(walks), shapely.STRtree(wareas)
    # the survey: trees, lights, parcels (its own metres -> lat/lon -> ours)
    S = json.load(open(os.path.join(SURVEY, "survey.json"))); A = S["meta"]["to_latlng"]
    s2m = lambda x, y: (((A["lng"][0] * x + A["lng"][1] * y + A["lng"][2]) - lon0) * kx, ((A["lat"][0] * x + A["lat"][1] * y + A["lat"][2]) - lat0) * ky)
    trees = np.array([s2m(t[0], t[1]) for t in S["trees"]]); lights = np.array([s2m(l[0], l[1]) for l in json.load(open(os.path.join(SURVEY, "lights.json")))["lights"]])
    cover = Polygon([s2m(x, y) for x, y in S["league"][0]]).buffer(400 * FT)
    homes = [Polygon([s2m(x, y) for x, y in p["poly"][0]] if isinstance(p["poly"][0][0], list) else [s2m(x, y) for x, y in p["poly"]]).buffer(0)
             for p in S["parcels"] if p.get("poly") and ("resid" in (p.get("use") or "").lower() or "apart" in (p.get("cls") or "").lower())]
    homes_u = unary_union(homes)
    # streets inside
    segs = []
    for g, pr in streets:
        cls, one = pr.get("CLASS"), pr.get("ONEWAY")
        if cls in ("1", "6", "7"): continue
        part = g.intersection(near)
        for L in shapely.get_parts(part):
            if L.geom_type == "LineString" and L.length > 1: segs.append((L, pr))
    rows = []
    cutlog = []
    for L, pr in segs:
        n = L.length; row = pr.get("ROW"); one = pr.get("ONEWAY"); spd = pr.get("SPEEDLIMIT")
        d = np.arange(END, n - END, STEP) if n > 2 * END + 1 else np.array([n / 2])
        widths, walk_sides, walk_w = [], 0, []
        div = one == 2                                  # a divided road's carriageway: one side is the median
        reach_side = SIDE_DIV if div else SIDE
        for t in d:
            p = L.interpolate(t); a = L.interpolate(min(t + 1, n)); b = L.interpolate(max(t - 1, 0))
            dx, dy = a.x - b.x, a.y - b.y; h = math.hypot(dx, dy) or 1
            nx, ny = -dy / h, dx / h
            cut = LineString([(p.x - nx * REACH, p.y - ny * REACH), (p.x + nx * REACH, p.y + ny * REACH)])
            pc = cut.intersection(pave)
            piece = [q for q in shapely.get_parts(pc) if q.distance(p) < 0.5]
            w = piece[0].length if piece else None
            if w: widths.append(w)
            found = 0
            for sgn in (-1, 1):
                ray = LineString([(p.x, p.y), (p.x + sgn * nx * reach_side, p.y + sgn * ny * reach_side)])
                hit = [walks[i] for i in wtree.query(ray, predicate="intersects")]
                if hit:
                    found += 1
                    far = LineString([(p.x, p.y), (p.x + sgn * nx * (reach_side + 5), p.y + sgn * ny * (reach_side + 5))])
                    ar = [wareas[i] for i in atree.query(far, predicate="intersects")]
                    ws = [q.length for a_ in ar for q in shapely.get_parts(far.intersection(a_)) if q.length > 0.3]
                    if ws: walk_w.append(min(ws))
            walk_sides += min(found, 1) * 2 if div else found
        # driveways touching this street: their extent along it
        dw = [drives[i] for i in dtree.query(L.buffer(15), predicate="intersects")]
        ext = 0.0
        for D in dw:
            pr_ = [L.project(Point(c)) for c in D.exterior.coords]
            ext += max(0.0, min(max(pr_), n) - max(min(pr_), 0))
        W = float(np.median(widths)) if widths else None
        if one == 2 or W is None: sides = 0
        elif row == "residential": sides = 2 if W >= RES_BOTH else 1 if W >= RES_ONE else 0
        else: sides = 2 if W >= ART_BOTH else 1 if W >= ART_ONE else 0
        curb = max(0.0, sides * (n - 2 * CLEAR) - (ext if sides else 0))
        inside_cov = L.within(cover.buffer(1)) or L.intersection(cover).length > 0.9 * n
        tr = int((np.hypot(*(trees - [0, 0]).T) >= 0).sum()) if False else None
        Lb12, Lb15 = L.buffer(12), L.buffer(15)
        ntrees = int(shapely.contains_xy(Lb12, trees[:, 0], trees[:, 1]).sum()) if inside_cov else None
        nlights = int(shapely.contains_xy(Lb15, lights[:, 0], lights[:, 1]).sum()) if inside_cov else None
        rows.append({"name": pr.get("FULLNAME"), "row": row, "class": pr.get("CLASS"), "oneway": one, "speed": spd,
                     "m": n, "width_ft": W / FT if W else None, "cuts": len(d), "sidewalk_sides_share": walk_sides / (2 * len(d)),
                     "sidewalk_widths_ft": [w / FT for w in walk_w], "driveways": len(dw), "driveway_curb_m": ext,
                     "parking_sides": sides, "parking_curb_m": curb, "spaces": curb / SPACE,
                     "trees": ntrees, "lights": nlights, "survey_covers": bool(inside_cov)})
    # roll up
    def share(f, w="m", sel=lambda r: True):
        R = [r for r in rows if sel(r)]; T = sum(r[w] for r in R); return sum(r[w] for r in R if f(r)) / T if T else None
    def wmed(vals):
        v = sorted(vals); c = np.cumsum([x[1] for x in v]); return v[int(np.searchsorted(c, c[-1] / 2))][0] if v else None
    res_ = lambda r: r["row"] == "residential"; art = lambda r: r["row"] != "residential"
    km = sum(r["m"] for r in rows) / 1000
    walkw = [w for r in rows for w in r["sidewalk_widths_ft"]]
    cov = [r for r in rows if r["survey_covers"]]
    spaces = sum(r["spaces"] for r in rows)
    sp_res = sum(r["spaces"] for r in rows if res_(r)); sp_art = sum(r["spaces"] for r in rows if art(r))
    curb_total = sum(2 * r["m"] for r in rows if r["oneway"] != 2)
    lots_in = [g.intersection(area) for g in lots if g.intersects(area)]
    lot_m2 = sum(g.area for g in lots_in); lot_home = sum(g.intersection(homes_u).area for g in lots_in)
    drv_in = [g for g in drives if g.intersects(area)]
    PN = json.load(open(os.path.join(OUT, "pilots_norfolk.json")))
    pil = PN["leagues"][GB.GHENT[0]] if GB.AREA == "gnl" else PN["pilots"]["Ghent"]  # the League alone, or both leagues
    hh, cph = pil["cars_today"]["households"], pil["cars_today"]["cars_a_household"]
    inc = os.path.join(OUT, f"ghent_income{GB.AREA_TAG}.json")
    if os.path.exists(inc):     # households and cars by housing-unit share (ghent_income.py), not by area
        L = json.load(open(inc))["ledger"]
        hh, cph = L["households"], L["cars"]["cars"] / L["households"]
    cars = hh * cph
    off_lo = lot_home / LOT_M2 + len(drv_in) * 1; off_hi = lot_home / LOT_M2 + len(drv_in) * 2
    res = {"what": __doc__.split("\n\n")[0],
           "jason": "And eliminate street parking. Ghent-streets has info on the geometry - walkability here is technically achieved but the quality is quite low",
           "streets_km": round(km, 2), "residential_km": round(sum(r["m"] for r in rows if res_(r)) / 1000, 2),
           "quality": {
               "curb_to_curb_ft_median": {"residential": wmed([(r["width_ft"], r["m"]) for r in rows if res_(r) and r["width_ft"]]),
                                          "arterial_and_collector": wmed([(r["width_ft"], r["m"]) for r in rows if art(r) and r["width_ft"]])},
               "arterial_and_collector_crossings_ft": sorted({(r["name"], round(r["width_ft"])) for r in rows if art(r) and r["width_ft"] and r["m"] > 60}, key=lambda x: -x[1])[:14],
               "speed_limit_share_of_street": {str(s): round(share(lambda r, s=s: r["speed"] == s), 3) for s in sorted({r["speed"] for r in rows if r["speed"]})},
               "sidewalk_on_a_side_share": round(sum(r["sidewalk_sides_share"] * r["m"] for r in rows) / sum(r["m"] for r in rows), 3),
               "sidewalk_on_a_side_share_residential": round(sum(r["sidewalk_sides_share"] * r["m"] for r in rows if res_(r)) / sum(r["m"] for r in rows if res_(r)), 3),
               "sidewalk_width_ft": {"cuts": len(walkw), "median": float(np.median(walkw)) if walkw else None,
                                     "under_4": round(np.mean(np.array(walkw) < 4), 3), "4_to_5": round(np.mean((np.array(walkw) >= 4) & (np.array(walkw) < 5)), 3),
                                     "5_to_6": round(np.mean((np.array(walkw) >= 5) & (np.array(walkw) < 6)), 3), "6_up": round(np.mean(np.array(walkw) >= 6), 3)},
               "driveways_per_100_m_of_street": round(sum(r["driveways"] for r in rows) / km / 10, 2),
               "parked_cars_line_this_share_of_curb": round(sum(r["parking_curb_m"] for r in rows) / curb_total, 3),
               "city_trees_per_100_m_of_street_where_surveyed": round(sum(r["trees"] for r in cov) / (sum(r["m"] for r in cov) / 100), 2),
               "streets_with_no_city_tree_share_where_surveyed": round(sum(r["m"] for r in cov if r["trees"] == 0) / sum(r["m"] for r in cov), 3),
               "streetlights_per_100_m_where_surveyed": round(sum(r["lights"] for r in cov) / (sum(r["m"] for r in cov) / 100), 2),
               "surveyed_km": round(sum(r["m"] for r in cov) / 1000, 2)},
           "parking": {"curb_spaces": round(spaces), "on_residential_streets": round(sp_res), "on_collectors_and_arterials": round(sp_art),
                       "curb_lane_acres": round(spaces * SPACE * 7 * FT / 4046.86, 2),
                       "parking_lot_acres": round(lot_m2 / 4046.86, 2), "lot_acres_on_home_parcels": round(lot_home / 4046.86, 2),
                       "lot_spaces_at_30_m2": round(lot_m2 / LOT_M2), "on_home_parcels": round(lot_home / LOT_M2),
                       "driveways": len(drv_in),
                       "households": hh, "cars_a_household": cph, "cars": round(cars),
                       "home_off_street_spaces_range": [round(off_lo), round(off_hi)],
                       "cars_without_an_off_street_space_range": [round(max(0, cars - off_hi)), round(max(0, cars - off_lo))]},
           "streets": [{k: (round(v, 2) if isinstance(v, float) else v) for k, v in r.items() if k != "sidewalk_widths_ft"} for r in rows],
           "rules": {"residential_both_sides_ft": 26, "residential_one_side_ft": 20, "arterial_both_sides_ft": 36, "arterial_one_side_ft": 29,
                     "space_ft": 20, "clear_at_each_end_ft": 20, "lot_m2_a_space": LOT_M2, "driveway_cars": [1, 2]},
           "limits": ["The City's data doesn't map curb parking, signs or meters: the spaces are what the widths allow by our rule, not what is posted.",
                      "Sidewalk widths are where a cut perpendicular to the street crosses the City's sidewalk polygons, so a cut at a corner or a driveway apron can read wide.",
                      "Trees are the City's inventory (street and park trees it maintains), not every tree; private yard trees shade sidewalks too.",
                      "Off-street: lots on home parcels are counted for residents; lots on churches, shops and the hospital are not. Garages aren't mapped."]}
    json.dump(res, open(os.path.join(OUT, f"ghent_curbs{GB.AREA_TAG}.json"), "w"), indent=1)
    print(json.dumps({k: v for k, v in res.items() if k not in ("streets", "limits")}, indent=1))


if __name__ == "__main__":
    main()
