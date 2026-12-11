"""Fetch what a walk along a street passes: building footprints, parking lots, driveways, sidewalks, pavement and
traffic signals from the city's utilities base map, plus crashes, speed studies and new business licenses from its
open-data portal, shops, services and service roads from OpenStreetMap, and the Census Bureau's water areas (TIGER
area hydrography) around the city. Writes data/raw/ (gitignored). Business
owners' names and mailing addresses are dropped at fetch time and never written.

    python3 data/scripts/fetch_street_life.py            # or name some: pavement signals water tables
"""
import csv
import io
import json
import os
import urllib.parse

from shapely.geometry import shape
from shapely.ops import unary_union

from fetch_norfolk import GIS, LAYERS, RAW, arcgis, get

LAND = "https://gisshare.norfolk.gov/pubserver/rest/services/CONUtilities/Utilities_Landbase/MapServer"
GEO = {
    "buildings": (f"{LAND}/24", "OBJECTID,YR_BUILT,NO_UNITS", 2000),
    "parking": (f"{LAND}/19", "OBJECTID", 2000),
    "driveways": (f"{LAND}/18", "OBJECTID", 2000),
    # Sidewalks as drawn on the base map (polygons): fuller than the line layer, which misses downtown Granby.
    "sidewalk_areas": (f"{LAND}/6", "OBJECTID", 2000),
    "pavement": (f"{LAND}/20", "OBJECTID", 25),  # the "Road" layer: curb-to-curb pavement, dissolved, so big
    "signals": (f"{GIS}/Transportation_Group_OpenData/MapServer/0", "OBJECTID,UNITTYPE,LOC,SERVSTAT", 2000),
}
# Rivers, bays, lakes and ponds (TIGER area hydrography, current vintage). The layer is national, so fetch what touches
# the city's census tracts' bounding box.
HYDRO = "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/Hydro/MapServer/1"
SODA = "https://data.norfolk.gov/resource"
CRASH_COLS = ["document_number", "datetime", "route_or_street_name", "crash_severity", "number_of_fatalities",
              "number_of_pedestrian_fatalities", "number_of_pedestrians_injured", "pedestrian_involved",
              "bicycle_involved", "speeding", "relation_to_roadway", "intersection_type", "latitude", "longitude"]
LICENSE_COLS = ["trading_as_name", "naics", "location_address", "business_opened_date"]
OVERPASS = "https://maps.mail.ru/osm/tools/overpass/api/interpreter"   # overpass-api.de refuses this network
OSM_Q = """[out:json][timeout:180];area["wikidata"="Q49231"]->.a;(nwr["shop"](area.a);
nwr["amenity"~"^(restaurant|cafe|bar|pub|fast_food|pharmacy|bank|ice_cream|library|post_office|clinic|dentist|doctors|
childcare|marketplace|cinema|theatre|community_centre|place_of_worship|veterinary|food_court|biergarten)$"](area.a);
nwr["craft"](area.a);nwr["office"](area.a);nwr["leisure"~"^(fitness_centre|sports_centre)$"](area.a););out center tags;"""


def soda(rid, cols, out):
    text = get(f"{SODA}/{rid}.csv?" + urllib.parse.urlencode({"$select": ",".join(cols), "$limit": 500000})).decode()
    rows = list(csv.DictReader(io.StringIO(text)))
    with open(os.path.join(RAW, out), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols)
        w.writeheader()
        w.writerows(rows)
    print(f"{out}: {len(rows)}")


def main(only=None):
    url, fields, geom = LAYERS["streets"]   # again, now with posted speeds
    for name, (u, flds, page) in {"streets": (url, fields, 2000), **GEO}.items():
        if only and name not in only:
            continue
        # The pavement polygons are dissolved into a few huge shapes that time the server out unless simplified
        # (to about half a meter, which doesn't move a curb line enough to matter for street widths).
        fc = arcgis(u, flds, True, page=page, simplify=0.000005 if name == "pavement" else None)
        with open(os.path.join(RAW, f"{name}.geojson"), "w") as f:
            json.dump(fc, f)
        print(f"{name}: {len(fc['features'])}")
    if not only or "water" in only:
        tracts = json.load(open(os.path.join(RAW, "census_tracts.geojson")))["features"]   # fetch_behavior.py
        bbox = unary_union([shape(t["geometry"]) for t in tracts]).bounds
        fc = arcgis(HYDRO, "NAME,MTFCC,AREAWATER", True, page=500, bbox=bbox)
        with open(os.path.join(RAW, "hydro_area.geojson"), "w") as f:
            json.dump(fc, f)
        print(f"hydro_area: {len(fc['features'])}")
    if only and "tables" not in only:
        return
    soda("w6gf-9gws", CRASH_COLS, "crashes.csv")
    soda("t9wi-yikh", ["street_location", "civic_league", "latitude", "longitude", "study_start_date",
                       "average_daily_volume", "speed_limit", "average_speed", "_85th_percentile_speed"],
         "speed_studies.csv")
    soda("dpi6-sct5", LICENSE_COLS, "licenses.csv")
    q = " ".join(OSM_Q.split("\n")).replace("|\n", "|").replace("| ", "|")
    osm = json.loads(get(OVERPASS + "?" + urllib.parse.urlencode({"data": q})))["elements"]
    keep = []
    for e in osm:
        lat, lon = (e["lat"], e["lon"]) if "lat" in e else (e["center"]["lat"], e["center"]["lon"])
        t = e.get("tags", {})
        keep.append({"id": f"{e['type']}/{e['id']}", "lat": lat, "lon": lon, "name": t.get("name", ""),
                     **{k: t.get(k, "") for k in ("shop", "amenity", "craft", "office", "leisure")}})
    with open(os.path.join(RAW, "osm_places.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(keep[0]))
        w.writeheader()
        w.writerows(keep)
    print(f"osm places: {len(keep)}")
    # Service roads (entrances, drive aisles, driveways): where one crosses the sidewalk line, a car can cross the walk.
    # The city's driveway polygons cover house driveways but not the entrances to shopping centers.
    q = '[out:json][timeout:180];area["wikidata"="Q49231"]->.a;way["highway"="service"](area.a);out geom tags;'
    ways = json.loads(get(OVERPASS + "?" + urllib.parse.urlencode({"data": q})))["elements"]
    fc = {"type": "FeatureCollection", "features": [
        {"type": "Feature", "properties": {"id": w["id"], "service": w.get("tags", {}).get("service", "")},
         "geometry": {"type": "LineString", "coordinates": [[g["lon"], g["lat"]] for g in w["geometry"]]}}
        for w in ways if len(w.get("geometry", [])) > 1]}
    with open(os.path.join(RAW, "osm_service.geojson"), "w") as f:
        json.dump(fc, f)
    print(f"osm service roads: {len(fc['features'])}")


if __name__ == "__main__":
    import sys
    main(set(sys.argv[1:]) or None)   # e.g. `fetch_street_life.py pavement signals tables` for just those
