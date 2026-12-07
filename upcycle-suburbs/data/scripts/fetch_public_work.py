"""Fetch what the redlining and public-work studies read (analyze_redlining.py, analyze_public_work.py).

  - Mapping Inequality (University of Richmond Digital Scholarship Lab): every HOLC map's areas, as GeoJSON; and the
    area descriptions (americanpanorama/HOLC_Area_Description_Data on GitHub, ad_data.json), joined on area_id.
  - Census TIGER: 2023 cartographic block groups for Virginia; 2023 military installations.
  - ACS 2019-2023 5-year summary file, table B25044 (tenure by vehicles available), all geographies. B19013, B03002
    and B25001 come from fetch_metros.py.
  - LEHD LODES 8, 2024, Virginia: workplace area characteristics for all jobs (JT00), all private jobs (JT02) and all
    federal jobs (JT04); origin-destination main and auxiliary files (JT00). The block crosswalk comes from
    fetch_metros.py (data/raw/lodes17/va_xwalk.csv.gz, 2020 blocks, the same as LODES 8).
  - Hampton Roads Transit's GTFS feed and the Census Bureau's 2020 block-group centres of population for Virginia, for
    the router (data/transit/access.py).
  - BEA regional tables: CAEMP25N (employment by industry, counties and metros, 2001-2022) and CAGDP2 (GDP by
    industry, counties, 2001-2025).
  - OpenStreetMap, through an Overpass mirror: footprints of shipyards, campuses, NASA Langley and the state's four
    terminals (three queries; the relations again with their members' geometry).

Writes data/raw/ (gitignored). Then run the router:

    MATRIX=data/raw/transit_run/tt_matrix.json python3 -I data/transit/access.py data/raw/gtfs/feed \\
        data/raw/cenpop/CenPop2020_Mean_BG51.txt data/raw/lodes24/va_od_main_JT00_2024.csv.gz \\
        data/raw/lodes24/va_od_aux_JT00_2024.csv.gz data/raw/transit_run/access_bg_rerun.json 4

    python3 data/scripts/fetch_public_work.py
"""
import io
import json
import os
import subprocess
import urllib.parse
import zipfile

from fetch_norfolk import RAW, get
from fetch_street_life import OVERPASS

MI = "https://dsl.richmond.edu/panorama/redlining/static/mappinginequality.json"
AD_REPO = "https://github.com/americanpanorama/holc_area_description_data"
TIGER_BG = "https://www2.census.gov/geo/tiger/GENZ2023/shp/cb_2023_51_bg_500k.zip"
TIGER_MIL = "https://www2.census.gov/geo/tiger/TIGER2023/MIL/tl_2023_us_mil.zip"
ACS = "https://www2.census.gov/programs-surveys/acs/summary_file/2023/table-based-SF/data/5YRData/acsdt5y2023-b25044.dat"
LODES = "https://lehd.ces.census.gov/data/lodes/LODES8/va/{}"
LODES_FILES = ["wac/va_wac_S000_JT00_2024.csv.gz", "wac/va_wac_S000_JT02_2024.csv.gz",
               "wac/va_wac_S000_JT04_2024.csv.gz", "od/va_od_main_JT00_2024.csv.gz", "od/va_od_aux_JT00_2024.csv.gz"]
GTFS = "https://gtfs.gohrt.com/gtfs/google_transit.zip"
CENPOP = "https://www2.census.gov/geo/docs/reference/cenpop2020/blkgrp/CenPop2020_Mean_BG51.txt"
BEA = ["https://apps.bea.gov/regional/zip/CAEMP25N.zip", "https://apps.bea.gov/regional/zip/CAGDP2.zip"]
OSM_Q = [
    """[out:json][timeout:120];(wr["industrial"="shipyard"]({b});wr["landuse"="port"]({b});
       wr["amenity"~"^(university|college)$"]({b});wr["name"~"Langley Research Center"]({b}););out geom tags;""",
]
OSM_BOX = "36.70,-76.65,37.30,-75.95"
OSM_TERMINALS = {"NIT": "36.895,-76.345,36.945,-76.300", "VIG": "36.860,-76.410,36.900,-76.360",
                 "PMT": "36.845,-76.350,36.875,-76.320", "NNMT": "36.955,-76.440,36.985,-76.400",
                 "WM": "37.260,-76.725,37.280,-76.700"}


def save(path, url, unzip=False):
    if os.path.exists(path):
        return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = get(url)
    with open(path, "wb") as f:
        f.write(data)
    if unzip:
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            z.extractall(os.path.dirname(path) if unzip is True else unzip)


def overpass(q):
    return get(OVERPASS + "?data=" + urllib.parse.quote(q))


def main():
    save(os.path.join(RAW, "holc", "mappinginequality.json"), MI)
    ad = os.path.join(RAW, "holc", "ad_data.json")
    if not os.path.exists(ad):
        tmp = os.path.join(RAW, "holc", "ad_repo")
        subprocess.run(["git", "clone", "--depth", "1", AD_REPO, tmp], check=True)
        os.replace(os.path.join(tmp, "ad_data.json"), ad)
    save(os.path.join(RAW, "tiger", "cb_2023_51_bg_500k.zip"), TIGER_BG, unzip=True)
    save(os.path.join(RAW, "tiger_mil", "tl_2023_us_mil.zip"), TIGER_MIL, unzip=True)
    save(os.path.join(RAW, "acs", "acsdt5y2023-b25044.dat"), ACS)
    for f in LODES_FILES:
        save(os.path.join(RAW, "lodes24", os.path.basename(f)), LODES.format(f))
    save(os.path.join(RAW, "gtfs", "google_transit.zip"), GTFS, unzip=os.path.join(RAW, "gtfs", "feed"))
    save(os.path.join(RAW, "cenpop", "CenPop2020_Mean_BG51.txt"), CENPOP)
    for u in BEA:
        save(os.path.join(RAW, "bea", os.path.basename(u)), u, unzip=True)
    od = os.path.join(RAW, "osm_anchors")
    os.makedirs(od, exist_ok=True)
    if not os.path.exists(os.path.join(od, "anchors.json")):
        open(os.path.join(od, "anchors.json"), "wb").write(overpass(OSM_Q[0].format(b=OSM_BOX)))
    if not os.path.exists(os.path.join(od, "anchors_2.json")):
        parts = "".join(f'wr["landuse"~"^(industrial|port|harbour)$"]["name"]({b});wr["amenity"="university"]({b});'
                        for b in OSM_TERMINALS.values())
        open(os.path.join(od, "anchors_2.json"), "wb").write(overpass(f"[out:json][timeout:90];({parts});out geom tags;"))
    if not os.path.exists(os.path.join(od, "anchors_rel.json")):
        ids = sorted({e["id"] for fn in ("anchors.json", "anchors_2.json")
                      for e in json.load(open(os.path.join(od, fn)))["elements"] if e["type"] == "relation"})
        open(os.path.join(od, "anchors_rel.json"), "wb").write(
            overpass(f"[out:json][timeout:90];rel(id:{','.join(map(str, ids))});out geom;"))


if __name__ == "__main__":
    main()
