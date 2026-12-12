"""Step zero: courtyard buildings on religious organisations' parking lots in Norfolk.

Jason, 12-12, on the building to pursue: a courtyard block, "and we could start by infilling parking lots". Virginia's
Faith in Housing law (Code of Virginia 15.2-2288.9, in force 1 January 2027 to 1 January 2031) lets a property
tax-exempt religious organisation or 501(c)(3) build housing by right on land it has owned five years, at no less
than 20 homes an acre or the densest housing within 500 feet, if 60% of the homes are affordable for 30 years.

What this measures, from Norfolk's assessor roll, parcel map, zoning and the city's mapped parking areas:
  1. Religious land: parcels the roll classes as religious (cemeteries left out), their ground, how much is paved
     for parking, how long held, and which the law's own exclusions touch (industrial zoning or an industrial
     neighbour; historic districts keep their own height rules).
  2. The densest housing within 500 feet of each, read from the roll's classes as a floor (an "apartment 49+" counts
     as 49 homes), which sets the by-right density.
  3. Homes that fit on the paved parking and on the vacant religious parcels: at the law's density, and as courtyard
     buildings (four floors on half the ground, the model's home of 1,267 square feet).
  4. One worked block in Ghent (EXAMPLE, by parcel number).
  5. For scale: all mapped parking in the city.

The roll here carries no owner names. Which parcels are in the airfield noise zones the law excludes is not tested.

Run:  python3 scripts/courtyard_lots.py
"""
import collections
import csv
import json
import os
import warnings

import pyproj
from shapely import STRtree
from shapely.geometry import shape
from shapely.ops import transform

warnings.simplefilter("ignore")
HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "..", "raw")
OUT = os.path.join(HERE, "..", "output")
ACRE = 4046.8564224
FT = 0.3048

RELIGIOUS = {"670": "vacant land", "671": "churches", "672": "churches with a residence", "673": "church schools",
             "674": "general", "675": "auxiliary buildings", "676": "health and assisted living"}   # 677 cemetery left out
PARKING_LOT_CLASS = "456"
INDUSTRIAL = ("I-L", "I-G", "I-DW", "I-W")
HELD_BEFORE = "2022-01-01"                       # five years before the law takes effect
LAW_FLOOR = 20.0                                 # homes an acre, 15.2-2288.9(D)(ii)
NEAR = 500 * FT                                  # "within 500 feet of the property line"
# a floor on the homes in a parcel, from the roll's class (condominiums are counted by their accounts)
MIN_HOMES = {"401": 5, "402": 5, "403": 12, "404": 12, "405": 49, "406": 49, "407": 49, "418": 1, "520": 2, "521": 2,
             "530": 3, "531": 3, "540": 4, "541": 4, "510": 1, "511": 1, "512": 1, "513": 1, "514": 1, "515": 1}
CONDO = {"550", "551", "552", "553", "554", "555", "556", "557", "558"}
# courtyard buildings (ours): four floors on half the ground, the model's home
FLOORS, COVER, HOME_SQFT = 4, 0.5, 1267.0
COURTYARD = FLOORS * COVER * 43_560.0 / HOME_SQFT          # homes an acre
MIN_LOT = 0.1 * ACRE                                       # paved ground enough for one small building
# Norfolk Zoning Ordinance, read at source (the city's site as built 19 October 2026)
HC_G2 = {"lot_square_feet_a_home": 1650.0, "height_feet_max": 35.0, "floors": 3, "coverage_max": 0.55, "spaces_a_home": 1.0}  # 3.6.6, 3.6.3
CITY_SPACES_A_HOME = 0.5                                   # Table 5.1.7(D), multi-family, every character district
SPACE_SQFT = 300.0                                         # ours: a space with its share of the aisle
# Alicia Pederson, "Courtyard Block Essentials", 28 July 2025, read at source: "A 20,000 sqft, 4 story building might
# cost between $4-6M"
HER_BUILDING = {"square_feet": 20_000.0, "floors": 4, "cost_low": 4e6, "cost_high": 6e6}
# the worked block, by parcel number: a church, the religious lots that touch it, and the commercial lot between
EXAMPLE = {"1428703387": "the church's own parcel", "1428705310": "a religious parcel beside it, classed vacant land",
           "1428702386": "a second religious parcel, classed vacant land", "1428702248": "a third, classed vacant land",
           "1428704230": "a commercial parking lot touching both, not classed religious"}


def main():
    T = pyproj.Transformer.from_crs(4326, 32618, always_xy=True).transform
    roll = collections.defaultdict(list)
    with open(os.path.join(RAW, "assessments.csv"), newline="") as fh:
        for r in csv.DictReader(fh):
            roll[r["gpin"]].append(r)
    zone, league = {}, {}
    with open(os.path.join(RAW, "norfolk_parcels_joined.csv"), newline="") as fh:
        for r in csv.DictReader(fh):
            zone[r["gpin"]], league[r["gpin"]] = r["zone"], r["league"]

    gp, geom = [], []
    for f in json.load(open(os.path.join(RAW, "parcels.geojson")))["features"]:
        if f["geometry"]:
            gp.append(str(f["properties"]["GPIN"]))
            geom.append(transform(T, shape(f["geometry"])).buffer(0))
    tree = STRtree(geom)
    park = [transform(T, shape(f["geometry"])).buffer(0) for f in json.load(open(os.path.join(RAW, "parking.geojson")))["features"] if f["geometry"]]
    ptree = STRtree(park)

    code = lambda g: (roll[g][0]["property_class_description"].split(" ")[0] if g in roll else "")
    def homes_floor(g):
        c = code(g)
        return len(roll[g]) if c in CONDO else MIN_HOMES.get(c, 0)
    def paved(s):
        return sum(s.intersection(park[i]).area for i in ptree.query(s) if s.intersects(park[i]))
    def densest_near(s):
        best = 0.0
        for i in tree.query(s.buffer(NEAR)):
            if geom[i].distance(s) <= NEAR and geom[i].area > 0:
                h = homes_floor(gp[i])
                if h:
                    best = max(best, h / (geom[i].area / ACRE))
        return best
    ind = [i for i, g in enumerate(gp) if zone.get(g, "") in INDUSTRIAL]
    itree = STRtree([geom[i] for i in ind]) if ind else None
    def industrial(g, s):
        return zone.get(g, "") in INDUSTRIAL or (itree is not None and any(geom[ind[j]].distance(s) < 1.0 for j in itree.query(s.buffer(1.0))))

    rows = []
    for i, g in enumerate(gp):
        c = code(g)
        if c not in RELIGIOUS:
            continue
        s = geom[i]
        t = (roll[g][0].get("transfer_date") or "")[:10]
        rows.append({"gpin": g, "class": RELIGIOUS[c], "m2": s.area, "paved": paved(s), "held": bool(t) and t < HELD_BEFORE,
                     "no_date": not t, "zone": zone.get(g, ""), "league": league.get(g, ""), "historic": zone.get(g, "").startswith("HC"),
                     "industrial": industrial(g, s), "near": densest_near(s), "land_value": float(roll[g][0].get("current_land_value") or 0)})

    def tally(rs):
        ok = [r for r in rs if r["held"] and not r["industrial"]]
        lots = [r for r in ok if r["paved"] >= MIN_LOT]
        vac = [r for r in ok if r["class"] == "vacant land"]
        by_law = lambda r: max(LAW_FLOOR, r["near"])
        return {
            "parcels": len(rs), "acres": sum(r["m2"] for r in rs) / ACRE, "paved_parking_acres": sum(r["paved"] for r in rs) / ACRE,
            "assessed_land": sum(r["land_value"] for r in rs),
            "held_five_years": sum(r["held"] for r in rs), "no_transfer_date": sum(r["no_date"] for r in rs),
            "industrial_or_beside_it": sum(r["industrial"] for r in rs), "in_a_historic_district": sum(r["historic"] for r in rs),
            "meeting_the_laws_tests_we_can_check": {
                "parcels": len(ok), "acres": sum(r["m2"] for r in ok) / ACRE,
                "paved_parking": {"parcels_with_any": sum(r["paved"] > 0 for r in ok), "acres": sum(r["paved"] for r in ok) / ACRE,
                                  "parcels_with_a_tenth_of_an_acre": len(lots), "their_paved_acres": sum(r["paved"] for r in lots) / ACRE,
                                  "homes_at_the_laws_floor_of_20_an_acre": sum(r["paved"] for r in lots) / ACRE * LAW_FLOOR,
                                  "homes_at_the_laws_density": sum(r["paved"] / ACRE * by_law(r) for r in lots),
                                  "homes_as_courtyard_buildings": sum(r["paved"] for r in lots) / ACRE * COURTYARD,
                                  "of_them_in_a_historic_district_parcels": sum(r["historic"] for r in lots)},
                "vacant_land_parcels": {"parcels": len(vac), "acres": sum(r["m2"] for r in vac) / ACRE,
                                        "acres_not_paved": sum(r["m2"] - r["paved"] for r in vac) / ACRE,
                                        "homes_on_the_unpaved_part_at_the_laws_density": sum((r["m2"] - r["paved"]) / ACRE * by_law(r) for r in vac),
                                        "homes_on_the_unpaved_part_as_courtyard_buildings": sum(r["m2"] - r["paved"] for r in vac) / ACRE * COURTYARD},
                "median_by_right_density_homes_an_acre": sorted(by_law(r) for r in ok)[len(ok) // 2] if ok else None,
                "share_where_the_neighbours_set_it_above_20": sum(r["near"] > LAW_FLOOR for r in ok) / len(ok) if ok else None}}

    city = tally(rows)
    by_class = {k: {"parcels": sum(r["class"] == k for r in rows), "acres": sum(r["m2"] for r in rows if r["class"] == k) / ACRE,
                    "paved_parking_acres": sum(r["paved"] for r in rows if r["class"] == k) / ACRE} for k in RELIGIOUS.values()}
    ghent = tally([r for r in rows if "ghent" in r["league"].lower()])

    # 4. the worked block
    ix = {g: i for i, g in enumerate(gp)}
    ex = {}
    for g, what in EXAMPLE.items():
        s = geom[ix[g]]
        rr = s.minimum_rotated_rectangle.exterior.coords
        e = sorted(((rr[k + 1][0] - rr[k][0]) ** 2 + (rr[k + 1][1] - rr[k][1]) ** 2) ** 0.5 for k in range(2))
        near = densest_near(s)
        t = (roll[g][0].get("transfer_date") or "")[:4]
        ex[what] = {"acres": s.area / ACRE, "about_feet": [round(e[0] / FT), round(e[1] / FT)], "paved_parking_acres": paved(s) / ACRE,
                    "roll_class": roll[g][0]["property_class_description"], "zone": zone.get(g, ""), "last_transfer_year": t,
                    "assessed_land": float(roll[g][0].get("current_land_value") or 0),
                    "densest_housing_within_500_feet_homes_an_acre_at_least": near,
                    "by_right_density_under_the_law": max(LAW_FLOOR, near) if code(g) in RELIGIOUS else None}
    rel = [w for g, w in EXAMPLE.items() if code(g) in RELIGIOUS]
    pav_rel = sum(ex[w]["paved_parking_acres"] for w in rel)
    dens = max(ex[w]["by_right_density_under_the_law"] for w in rel)
    side = EXAMPLE["1428705310"]
    sqft = ex[side]["acres"] * 43_560.0
    fits = sqft * HC_G2["coverage_max"] * HC_G2["floors"] / HOME_SQFT          # the district's height and coverage
    allowed = ex[side]["acres"] * ex[side]["by_right_density_under_the_law"]
    homes = min(fits, allowed)
    park_share = lambda per: homes * per * SPACE_SQFT / sqft
    example = {"parcels": ex,
               "paved_parking_on_the_religious_parcels_acres": pav_rel,
               "paved_parking_with_the_commercial_lot_acres": sum(v["paved_parking_acres"] for v in ex.values()),
               "the_paved_lot_beside_the_church": {
                   "acres": ex[side]["acres"], "square_feet": sqft,
                   "homes_todays_zoning_allows": sqft / HC_G2["lot_square_feet_a_home"],
                   "todays_zoning_homes_an_acre": 43_560.0 / HC_G2["lot_square_feet_a_home"],
                   "homes_the_law_allows_at_least": allowed,
                   "homes_that_fit_in_three_floors_on_55_percent": fits, "homes": homes,
                   "share_of_the_lot": {"the_building": HC_G2["coverage_max"],
                                        "parking_at_one_space_a_home": park_share(HC_G2["spaces_a_home"]),
                                        "left_open_with_that_parking": 1 - HC_G2["coverage_max"] - park_share(HC_G2["spaces_a_home"]),
                                        "parking_at_the_citys_half_space": park_share(CITY_SPACES_A_HOME),
                                        "left_open_with_no_parking": 1 - HC_G2["coverage_max"]},
                   "homes_as_four_floor_courtyard_buildings": ex[side]["acres"] * COURTYARD},
               "all_the_religious_paving_here": {"acres": pav_rel, "homes_by_right_at_least": pav_rel * dens,
                                                 "homes_in_three_floors_on_55_percent":
                                                     pav_rel * 43_560.0 * HC_G2["coverage_max"] * HC_G2["floors"] / HOME_SQFT,
                                                 "homes_as_courtyard_buildings": pav_rel * COURTYARD},
               "norfolks_rules_here": {**HC_G2, "spaces_a_home_elsewhere_in_the_city": CITY_SPACES_A_HOME},
               "note": "The historic district keeps its own height under the law. A parking space with its share of the "
                       "aisle is taken as 300 square feet."}

    # 5. all mapped parking
    cls = collections.defaultdict(float)
    tot = 0.0
    for i, g in enumerate(gp):
        c = code(g)
        if c == PARKING_LOT_CLASS or c in RELIGIOUS:
            cls["commercial parking lots" if c == PARKING_LOT_CLASS else "religious parcels"] += paved(geom[i])
    tot = sum(p.area for p in park)
    scale = {"mapped_parking_acres": tot / ACRE, "polygons": len(park),
             "share_of_a_courtyard_lot_the_citys_half_space_takes": COURTYARD * CITY_SPACES_A_HOME * SPACE_SQFT / 43_560.0,
             "on_religious_parcels_acres": cls["religious parcels"] / ACRE, "on_commercial_parking_lot_parcels_acres": cls["commercial parking lots"] / ACRE,
             "homes_if_all_of_it_were_courtyard_buildings": tot / ACRE * COURTYARD}

    # 6. the building against the builder's ledger (builders_ledger.py), if it has been run
    ledger = None
    lp = os.path.join(OUT, "builders_ledger.json")
    if os.path.exists(lp):
        B = json.load(open(lp))
        cw = B["capital_at_work"]["a_city_building_on_leased_ground"]
        cost = B["a_home_in_the_plan"]["building_cost"]
        ledger = {"her_building": {**HER_BUILDING,
                                   "dollars_a_square_foot": [HER_BUILDING["cost_low"] / HER_BUILDING["square_feet"],
                                                             HER_BUILDING["cost_high"] / HER_BUILDING["square_feet"]],
                                   "homes_at_the_models_home": HER_BUILDING["square_feet"] / HOME_SQFT,
                                   "dollars_a_home_at_the_models_home": [HER_BUILDING["cost_low"] / HER_BUILDING["square_feet"] * HOME_SQFT,
                                                                         HER_BUILDING["cost_high"] / HER_BUILDING["square_feet"] * HOME_SQFT]},
                  "the_models_building_cost_a_home": cost, "the_models_dollars_a_square_foot": cost / HOME_SQFT,
                  "months_and_margin_to_match_the_house": {
                      k: {"months_start_to_completion": cw[k]["months_start_to_completion"],
                          "relative_standard_error_percent": cw[k]["relative_standard_error_percent"],
                          "margin_on_leased_ground": cw[k]["margin_on_building_cost_to_match_the_house"],
                          "margin_if_the_builder_bought_the_land": cw[k]["margin_to_match_if_the_builder_bought_the_land"]}
                      for k in ("5 to 9 homes", "10 to 19 homes", "20 homes or more") if k in cw}}

    out = {"what": "Religious organisations' land and parking in Norfolk against Virginia's Faith in Housing law, and courtyard buildings on it.",
           "the_law": {"section": "Code of Virginia 15.2-2288.9", "in_force": "1 January 2027 to 1 January 2031", "floor_homes_an_acre": LAW_FLOOR,
                       "held_before": HELD_BEFORE, "affordable_share": 0.6, "affordable_years": 30},
           "courtyard_buildings": {"floors": FLOORS, "share_of_ground_built_on": COVER, "home_square_feet": HOME_SQFT, "homes_an_acre": COURTYARD},
           "norfolk": city, "by_roll_class": by_class, "ghent_civic_leagues": ghent, "a_block_in_ghent": example, "all_mapped_parking": scale,
           "the_building_in_the_builders_ledger": ledger,
           "note": "Homes near a parcel are a floor read from roll classes, so the by-right density is a floor too. Not tested: who the "
                   "owner is and whether it is tax-exempt, the airfield noise zones the law excludes, flood and historic rules."}
    json.dump(out, open(os.path.join(OUT, "courtyard_lots.json"), "w"), indent=1)

    m = city["meeting_the_laws_tests_we_can_check"]
    print(f"religious parcels: {city['parcels']}, {city['acres']:,.0f} acres, {city['paved_parking_acres']:,.0f} paved; held five years {city['held_five_years']} "
          f"(no date {city['no_transfer_date']}); industrial or beside {city['industrial_or_beside_it']}; historic {city['in_a_historic_district']}; land ${city['assessed_land']/1e6:,.0f}M")
    for k, v in by_class.items():
        print(f"   {k}: {v['parcels']} parcels, {v['acres']:,.0f} acres, {v['paved_parking_acres']:,.1f} paved")
    pp, vv = m["paved_parking"], m["vacant_land_parcels"]
    print(f"meeting the tests: {m['parcels']} parcels, {m['acres']:,.0f} acres; paved {pp['acres']:,.0f} acres on {pp['parcels_with_any']} parcels; "
          f"{pp['parcels_with_a_tenth_of_an_acre']} with a tenth of an acre ({pp['their_paved_acres']:,.0f} acres, {pp['of_them_in_a_historic_district_parcels']} historic)")
    print(f"   homes on that paving: {pp['homes_at_the_laws_floor_of_20_an_acre']:,.0f} at 20 an acre; {pp['homes_at_the_laws_density']:,.0f} at the law's density; "
          f"{pp['homes_as_courtyard_buildings']:,.0f} as courtyard buildings ({COURTYARD:.1f} an acre)")
    print(f"   vacant religious land: {vv['parcels']} parcels, {vv['acres']:,.0f} acres ({vv['acres_not_paved']:,.0f} unpaved): "
          f"{vv['homes_on_the_unpaved_part_at_the_laws_density']:,.0f} homes at the law's density, {vv['homes_on_the_unpaved_part_as_courtyard_buildings']:,.0f} as courtyard buildings")
    print(f"   median by-right density {m['median_by_right_density_homes_an_acre']:.0f} an acre; neighbours set it above 20 for {m['share_where_the_neighbours_set_it_above_20']:.0%}")
    g = ghent["meeting_the_laws_tests_we_can_check"]
    print(f"Ghent leagues: {ghent['parcels']} parcels, {ghent['acres']:.1f} acres, paved {ghent['paved_parking_acres']:.1f}; lots {g['paved_parking']['parcels_with_a_tenth_of_an_acre']}, "
          f"{g['paved_parking']['homes_at_the_laws_density']:.0f} homes at the law's density, {g['paved_parking']['homes_as_courtyard_buildings']:.0f} as courtyard buildings")
    for w, v in ex.items():
        print(f"   {w}: {v['acres']:.2f} ac, {v['about_feet']} ft, paved {v['paved_parking_acres']:.2f}, {v['roll_class']}, {v['zone']}, last transfer {v['last_transfer_year']}, "
              f"densest near {v['densest_housing_within_500_feet_homes_an_acre_at_least']:.0f}/ac")
    b = example["the_paved_lot_beside_the_church"]; a = example["all_the_religious_paving_here"]
    sh = b["share_of_the_lot"]
    print(f"   the paved lot: {b['acres']:.2f} ac ({b['square_feet']:,.0f} sq ft): today's zoning {b['homes_todays_zoning_allows']:.1f} homes ({b['todays_zoning_homes_an_acre']:.1f} an acre); "
          f"the law at least {b['homes_the_law_allows_at_least']:.1f}; three floors on 55% hold {b['homes_that_fit_in_three_floors_on_55_percent']:.1f}; "
          f"parking at one a home {sh['parking_at_one_space_a_home']:.0%} of the lot, leaving {sh['left_open_with_that_parking']:.0%} open; at half a space {sh['parking_at_the_citys_half_space']:.0%}; none {sh['left_open_with_no_parking']:.0%} open")
    print(f"   all religious paving here: {a['acres']:.2f} ac: {a['homes_by_right_at_least']:.0f} by right, {a['homes_as_courtyard_buildings']:.0f} as courtyard buildings")
    print(f"all mapped parking: {scale['mapped_parking_acres']:,.0f} acres in {scale['polygons']:,} pieces; religious {scale['on_religious_parcels_acres']:,.0f}; "
          f"commercial parking lots {scale['on_commercial_parking_lot_parcels_acres']:,.0f}; {scale['homes_if_all_of_it_were_courtyard_buildings']:,.0f} homes if all courtyard buildings")


if __name__ == "__main__":
    main()
