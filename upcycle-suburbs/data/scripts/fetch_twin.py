"""Fetch what the side-by-side map of Hampton Roads and Barcelona needs, into data/raw/twin/ (gitignored).

  - People: GHSL GHS-POP R2023A, epoch 2020, 3 arc-second grid (about 90 m), European Commission JRC. The same model
    on both sides: census counts spread onto built-up area.
  - Built surface, all and non-residential: GHSL GHS-BUILT-S R2023A, epoch 2020, 100 m (Mollweide).
  - Land: GHSL GHS-LAND R2022A, 100 m (Mollweide), the land fraction of each cell.
  - Shops, food and drink, offices; and land mapped as industrial, port, railway or military: OpenStreetMap, through
    maps.mail.ru's Overpass mirror (current to the minute; others we tried served months-old data), in tiles.
  - Official counts to check and rescale GHS-POP against: for Barcelona, municipal boundaries from OSM and the INE's
    population on 1 January 2020 (table 2861, the municipalities of Barcelona province); for Hampton Roads, the ACS by
    block group, already in data/raw/acs.
  - Transit timetables (GTFS): Hampton Roads Transit (already in data/raw/gtfs/feed); for Barcelona TMB (metro and
    bus), FGC, Rodalies (Renfe Cercanías), TRAM (Trambaix, Trambesòs) and one feed of four metropolitan bus operators, from
    the Mobility Database's mirror of each operator's own feed.

    python3 data/scripts/fetch_twin.py            # everything
    python3 data/scripts/fetch_twin.py osm        # only the OSM tiles
    python3 data/scripts/fetch_twin.py osm bcn    # only one frame's
"""
import json
import os
import sys
import time
import urllib.parse
import urllib.request

import twin

HERE = os.path.dirname(__file__)
RAW = os.path.join(HERE, "../raw/twin")
G = "https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL"
MDB = "https://storage.googleapis.com/storage/v1/b/mdb-latest/o"
GHSL = {
    "pop_hr.zip": f"{G}/GHS_POP_GLOBE_R2023A/GHS_POP_E2020_GLOBE_R2023A_4326_3ss/V1-0/tiles/"
                  "GHS_POP_E2020_GLOBE_R2023A_4326_3ss_V1_0_R6_C11.zip",
    "pop_bcn.zip": f"{G}/GHS_POP_GLOBE_R2023A/GHS_POP_E2020_GLOBE_R2023A_4326_3ss/V1-0/tiles/"
                   "GHS_POP_E2020_GLOBE_R2023A_4326_3ss_V1_0_R5_C19.zip",
    "land_hr.zip": f"{G}/GHS_LAND_GLOBE_R2022A/GHS_LAND_E2018_GLOBE_R2022A_54009_100/V1-0/tiles/"
                   "GHS_LAND_E2018_GLOBE_R2022A_54009_100_V1_0_R5_C12.zip",
    "land_bcn.zip": f"{G}/GHS_LAND_GLOBE_R2022A/GHS_LAND_E2018_GLOBE_R2022A_54009_100/V1-0/tiles/"
                    "GHS_LAND_E2018_GLOBE_R2022A_54009_100_V1_0_R5_C19.zip",
}
for v in ("GHS_BUILT_S_E2020_GLOBE_R2023A_54009_100", "GHS_BUILT_S_NRES_E2020_GLOBE_R2023A_54009_100"):
    for t in ("R5_C12", "R5_C19"):
        GHSL[f"{v}_{t}.zip"] = f"{G}/GHS_BUILT_S_GLOBE_R2023A/{v}/V1-0/tiles/{v}_V1_0_{t}.zip"
GTFS = {
    "tmb.zip": "es-barcelona-transports-metropolitans-de-barcelona-tmb-gtfs-2359.zip",
    "fgc.zip": "es-catalunya-ferrocarrils-de-la-generalitat-de-catalunya-gtfs-1856.zip",
    "rodalies.zip": "es-unknown-renfe-cercanias-gtfs-2653.zip",
    "tram.zip": "es-barcelona-tram-gtfs-1003.zip",
    "trambesos.zip": "es-barcelona-trambesos-gtfs-1004.zip",
    "bus892.zip": "es-barcelona-autos-castellbisbal-gtfs-892.zip",   # Soler i Sauret, Direxis, Avanza,
}
OVERPASS = os.environ.get("OVERPASS", "https://maps.mail.ru/osm/tools/overpass/api/interpreter")   # current to the minute
POI_AMENITY = ("restaurant|cafe|bar|pub|fast_food|pharmacy|bank|marketplace|ice_cream|food_court|post_office|"
               "clinic|doctors|dentist|library")
TILES = 4                                      # 4 x 4 tiles a frame, 11 km by 9 km each


def get(url, path, timeout=1800):
    if os.path.exists(path) and os.path.getsize(path) > 1000:
        return
    for i in range(4):
        try:
            with urllib.request.urlopen(url, timeout=timeout) as r, open(path, "wb") as f:
                f.write(r.read())
            return
        except Exception as e:                  # network hiccup: back off and retry
            print("retry", url, e)
            time.sleep(2 ** (i + 1))
    raise SystemExit(f"failed: {url}")


def overpass(q, path):
    if os.path.exists(path):
        return
    for i in range(12):
        try:
            data = urllib.parse.urlencode({"data": q}).encode()
            r = urllib.request.urlopen(OVERPASS, data=data, timeout=400).read()
            J = json.loads(r)
            if J.get("remark") and "runtime error" in J["remark"]:
                raise RuntimeError(J["remark"])
            with open(path, "w") as f:
                json.dump(J, f)
            return
        except Exception as e:
            print("retry", os.path.basename(path), str(e)[:80], flush=True)
            time.sleep(min(60, 10 * (i + 1)))
    raise SystemExit(f"failed: {path}")


def osm(keys):
    for key, f in twin.FRAMES.items():
        if key not in keys:
            continue
        s, w, n, e = twin.bbox(f, pad_km=0.6)
        order = [(i, j) for i in range(TILES) for j in range(TILES)]
        for i, j in (order[::-1] if os.environ.get("REVERSE") else order):   # a second worker from the other end
            ts, tn = s + (n - s) * i / TILES, s + (n - s) * (i + 1) / TILES
            tw, te = w + (e - w) * j / TILES, w + (e - w) * (j + 1) / TILES
            bb = f"{ts:.5f},{tw:.5f},{tn:.5f},{te:.5f}"
            q = (f'[out:json][timeout:300];(nwr["shop"]({bb});nwr["amenity"~"^({POI_AMENITY})$"]({bb});'
                 f'nwr["office"]({bb}););out center tags;')
            overpass(q, os.path.join(RAW, "osm", f"poi_{key}_{i}{j}.json"))
            q = (f'[out:json][timeout:300];(way["landuse"~"^(industrial|port|railway|military)$"]({bb});'
                 f'rel["landuse"~"^(industrial|port|railway|military)$"]({bb});way["military"]({bb});'
                 f'rel["military"]({bb}););out geom;')
            overpass(q, os.path.join(RAW, "osm", f"lu_{key}_{i}{j}.json"))
            print(key, i, j, "ok", flush=True)


INE = "https://servicios.ine.es/wstempus/js/ES/DATOS_TABLA/2861?nult=7&tip=AM"


def admin():
    s, w, n, e = twin.bbox(twin.FRAMES["bcn"])
    q = (f'[out:json][timeout:300];rel["boundary"="administrative"]["admin_level"="8"]'
         f'({s:.4f},{w:.4f},{n:.4f},{e:.4f});out geom;')
    overpass(q, os.path.join(RAW, "osm_admin", "bcn_munis.json"))
    for key, f in twin.FRAMES.items():               # place names, for labels
        s, w, n, e = twin.bbox(f)
        q = f'[out:json][timeout:120];node["place"~"^(city|town)$"]({s:.4f},{w:.4f},{n:.4f},{e:.4f});out;'
        overpass(q, os.path.join(RAW, "osm_admin", f"places_{key}.json"))
    get(INE, os.path.join(RAW, "osm_admin", "ine_2861.json"), timeout=300)


def main():
    for d in ("ghsl", "gtfs", "osm", "osm_admin"):
        os.makedirs(os.path.join(RAW, d), exist_ok=True)
    if sys.argv[1:2] != ["osm"]:
        for name, url in GHSL.items():
            get(url, os.path.join(RAW, "ghsl", name))
        for name, obj in GTFS.items():
            get(f"{MDB}/{obj}?alt=media", os.path.join(RAW, "gtfs", name))
        admin()
    osm(sys.argv[2:] or list(twin.FRAMES))


if __name__ == "__main__":
    main()
