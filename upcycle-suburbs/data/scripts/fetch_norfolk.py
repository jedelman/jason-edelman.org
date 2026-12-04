"""Fetch Norfolk's public parcel, assessment, street, sidewalk, sewer main, zoning and neighborhood data, plus 2020
Census block counts, ACS households by car ownership and LEHD job counts, into data/raw/ (gitignored). Owner names,
grantors, grantees and civic league officers' contact details are dropped at fetch time and never written.

    python3 data/scripts/fetch_norfolk.py
"""
import csv
import gzip
import io
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

RAW = os.path.join(os.path.dirname(__file__), "../raw")
UA = {"User-Agent": "upcycle-suburbs/0.1 (+https://github.com/jedelman/jason-edelman.org)"}
GIS = "https://gisshare.norfolk.gov/pubserver/rest/services/OpenData"
SEWER = "https://gisshare.norfolk.gov/pubserver/rest/services/CONUtilities/Utilities_SewerCollection_UN_test/MapServer"
SEWER_FIELDS = "OBJECTID,ownership,lifecyclestatus,diameter,material,date_installed,relined,calc_length"
TIGER = "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/Tracts_Blocks/MapServer/2"

LAYERS = {
    # name: (url, fields, keep geometry)
    "parcels": (f"{GIS}/Parcels/FeatureServer/1", "GPIN,LRSN", True),
    "streets": (f"{GIS}/Public_Works/FeatureServer/1", "UNIQUE_NO,FULLNAME,CLASS,VDOT,ROW,LENGTH,ONEWAY,SPEEDLIMIT,CAD_SPEEDLIMIT", True),
    "sidewalks": (f"{GIS}/Public_Works/FeatureServer/3", "OBJECTID,YEAR", True),
    "civic_leagues": (f"{GIS}/Neighborhoods_Group_OpenData/MapServer/0", "LEAGUE", True),
    "zoning": (f"{GIS}/Planning/FeatureServer/1", "ZONE", True),
    "planning_districts": (f"{GIS}/Planning/FeatureServer/2", "*", True),
    # The city's sewer mains (gravity and force), from its public utilities map service.
    "sewer_gravity": (f"{SEWER}/44", SEWER_FIELDS, True),
    "sewer_force": (f"{SEWER}/45", SEWER_FIELDS, True),
}
ASSESS = "https://data.norfolk.gov/resource/m5ya-5grb.csv"
ACS_B25044 = ("https://www2.census.gov/programs-surveys/acs/summary_file/2023/table-based-SF/data/5YRData/"
              "acsdt5y2023-b25044.dat")  # tenure by vehicles available, ACS 2019-2023, every geography
LODES = "https://lehd.ces.census.gov/data/lodes/LODES8/va/wac/va_wac_S000_JT00_2023.csv.gz"
ASSESS_KEEP = ["lrsn", "parcel_id", "extension", "gpin", "legal_description", "property_street_number",
               "property_street_name", "property_street_type", "unit_number", "property_zip", "acreage",
               "land_square_footage", "property_class_description", "property_use", "residential_finished_living",
               "commercial_building_area", "improvement_year_built", "current_improvement_value",
               "current_land_value", "current_total_value", "effective_year", "transfer_date", "consideration"]


def get(url, tries=5):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=300) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001 - retry any transport error
            if i == tries - 1:
                raise
            time.sleep(2 ** i)
            print(f"  retry {i + 1} {url[:90]}: {e}", file=sys.stderr)


def arcgis(url, fields, geometry, where="1=1", page=2000, simplify=None, bbox=None):
    """bbox: (west, south, east, north) in degrees, to keep only features that touch it."""
    meta = json.loads(get(f"{url}?f=json"))
    page = min(meta.get("maxRecordCount", 1000), page)
    near = {} if bbox is None else {"geometry": ",".join(map(str, bbox)), "geometryType": "esriGeometryEnvelope",
                                    "inSR": 4326, "spatialRel": "esriSpatialRelIntersects"}
    count = json.loads(get(f"{url}/query?" + urllib.parse.urlencode(
        {"where": where, "returnCountOnly": "true", "f": "json", **near})))["count"]

    def one(offset):
        q = {"where": where, "outFields": fields, "returnGeometry": str(geometry).lower(), "outSR": 4326,
             "orderByFields": meta.get("objectIdField") or "OBJECTID", "resultOffset": offset,
             "resultRecordCount": page, "f": "geojson", **near}
        if simplify:
            q["maxAllowableOffset"] = simplify   # degrees, since outSR is 4326
        return json.loads(get(f"{url}/query?" + urllib.parse.urlencode(q)))["features"]

    with ThreadPoolExecutor(6) as ex:
        feats = [f for chunk in ex.map(one, range(0, count, page)) for f in chunk]
    # With a bbox, TIGERweb's geojson query can return a polygon or two its count leaves out (the Chesapeake Bay, here):
    # harmless, since the analysis clips. Fewer than the count is always an error.
    if len(feats) < count or (bbox is None and len(feats) != count):
        raise SystemExit(f"{url}: got {len(feats)} of {count}")
    return {"type": "FeatureCollection", "features": feats}


def main():
    os.makedirs(RAW, exist_ok=True)
    for name, (url, fields, geom) in LAYERS.items():
        fc = arcgis(url, fields, geom)
        with open(os.path.join(RAW, f"{name}.geojson"), "w") as f:
            json.dump(fc, f)
        print(f"{name}: {len(fc['features'])}")

    blocks = arcgis(TIGER, "GEOID,HU100,POP100,AREALAND,AREAWATER,INTPTLAT,INTPTLON", False,
                    where="STATE='51' AND COUNTY='710'")
    rows = [f["properties"] for f in blocks["features"]]
    with open(os.path.join(RAW, "census_blocks_2020.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    print(f"census blocks: {len(rows)}")

    text = get(f"{ASSESS}?$limit=200000").decode()
    rdr = csv.DictReader(io.StringIO(text))
    with open(os.path.join(RAW, "assessments.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=ASSESS_KEEP)
        w.writeheader()
        n = 0
        for row in rdr:
            w.writerow({k: row.get(k, "") for k in ASSESS_KEEP})
            n += 1
    print(f"assessments: {n}")
    # Jobs by the block they're in (LEHD LODES 8, workplace area characteristics, all jobs, 2023), Norfolk only.
    text = gzip.decompress(get(LODES)).decode()
    rdr = csv.DictReader(io.StringIO(text))
    with open(os.path.join(RAW, "lodes_wac_2023.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=rdr.fieldnames)
        w.writeheader()
        n = 0
        for row in rdr:
            if row["w_geocode"].startswith("51710"):
                w.writerow(row)
                n += 1
    print(f"lodes blocks with jobs: {n}")
    # Households with and without a car, by block group (ACS 5-year, 2019-2023), Norfolk only.
    lines = get(ACS_B25044).decode().splitlines()
    keep = [lines[0]] + [x for x in lines[1:] if x.startswith("1500000US51710")]
    with open(os.path.join(RAW, "acs_b25044_bg.csv"), "w") as f:
        f.write("\n".join(x.replace("|", ",") for x in keep) + "\n")
    print(f"acs block groups: {len(keep) - 1}")
    with open(os.path.join(RAW, "FETCHED"), "w") as f:
        f.write(time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()) + "\n")


if __name__ == "__main__":
    main()
