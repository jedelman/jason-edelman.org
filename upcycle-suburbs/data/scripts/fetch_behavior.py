"""Fetch the behavioral side of the connectome: how Norfolk's workers get to work, and where they go.

  - ACS 2019-2023 5-year, B08141 (means of transportation to work by vehicles available; tracts) and B08301 (means
    of transportation to work; tracts and block groups), from the Census table-based summary files (no API key).
    Walking to work from a household with a car is the nearest public measure of walking by choice.
  - LEHD LODES 8 origin-destination, primary jobs (JT01), 2023: every home block to work block pair where either end
    is in Norfolk (main file: both ends in Virginia; aux file: work in Virginia, home out of state), and the block
    crosswalk's coordinates for every block in those pairs.
  - Census tract and block group outlines for Norfolk (TIGERweb, ACS 2023 vintage).
  - Norfolk's shared scooter and e-bike trips (Lime, data.norfolk.gov wqxq-hhe6), start tract to end tract, through
    November 2026: `python3 data/scripts/fetch_behavior.py lime` fetches only these.
  - CTPP 2017-2021 flows, Norfolk home tract to work tract, by means of transportation and by vehicles available
    (`python3 data/scripts/fetch_behavior.py ctpp`; needs a free API key, see ctpp()).
  - ACS 2019-2023 5-year, block groups: B19013 (median household income), B25064 (median gross rent) and B25003
    (tenure), for the permission study (`python3 data/scripts/fetch_behavior.py money` fetches only these).

Writes data/raw/ (gitignored).

    python3 data/scripts/fetch_behavior.py
"""
import csv
import gzip
import io
import json
import os
import sys
import urllib.parse
import urllib.request

from fetch_norfolk import RAW, arcgis, get

ACS = "https://www2.census.gov/programs-surveys/acs/summary_file/2023/table-based-SF/data/5YRData/acsdt5y2023-{}.dat"
LODES = "https://lehd.ces.census.gov/data/lodes/LODES8/va/"
TIGER = "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/tigerWMS_ACS2023/MapServer"
NORFOLK = "51710"
LIME_END = "2026-12-01"  # trips started before this date (the data is updated weekly)


def acs(table, levels):
    lines = get(ACS.format(table)).decode().splitlines()
    for level, prefix in levels.items():
        keep = [lines[0]] + [x for x in lines[1:] if x.startswith(prefix + NORFOLK)]
        with open(os.path.join(RAW, f"acs_{table}_{level}.csv"), "w") as f:
            f.write("\n".join(x.replace("|", ",") for x in keep) + "\n")
        print(f"acs {table} {level}: {len(keep) - 1}")


def lime():
    """Norfolk's shared scooter and e-bike trips (Lime), summed from start tract to end tract: all trips, and trips
    of a mile or less. The city publishes each trip's start and end census tract, not its points."""
    url = "https://data.norfolk.gov/resource/wqxq-hhe6.csv?"
    rows = {}
    for band, where in (("all", ""), ("short", " AND tripdistancemiles > 0 AND tripdistancemiles <= 1")):
        q = {"$select": "startingtract,endingtract,vehicle_type,count(*) AS n,min(startingdate) AS first",
             "$where": f"startingdate < '{LIME_END}'" + where,
             "$group": "startingtract,endingtract,vehicle_type", "$limit": 100000}
        for r in csv.DictReader(io.StringIO(get(url + urllib.parse.urlencode(q)).decode())):
            rows.setdefault((r["startingtract"], r["endingtract"], r["vehicle_type"]), {})[band] = int(r["n"])
    with open(os.path.join(RAW, "lime_od.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["start_tract", "end_tract", "vehicle", "trips", "trips_1mi"])
        for (a, z, v), n in sorted(rows.items()):
            w.writerow([a, z, v, n.get("all", 0), n.get("short", 0)])
    print(f"lime pairs: {len(rows)}, trips {sum(n.get('all', 0) for n in rows.values())}, "
          f"a mile or less {sum(n.get('short', 0) for n in rows.values())}")


def ctpp():
    """CTPP 2017-2021 (ACS special tabulation) flows from every Norfolk home tract to its work tract: B302103, means of
    transportation (18 lines), and B303202, vehicles available (6) by means (11). The API needs a free key from
    ctppdata.transportation.org (Manage API Keys), sent as the x-api-key header; in a Claude Code session the proxy
    adds it, elsewhere set CTPP_API_KEY."""
    url = "https://ctppdata.transportation.org/api/data/2021"
    key = os.environ.get("CTPP_API_KEY", "proxy-injected")
    num = lambda v: int(str(v).replace(",", "").replace("+/-", "") or 0)
    for table in ("B302103", "B303202"):
        body = json.dumps({"get": f"group({table})", "for": "tract:*", "in": "state:51 county:710",
                           "d-for": "tract:*", "d-in": "state:51 county:710"}).encode()
        rows, page = [], 1
        while True:
            req = urllib.request.Request(f"{url}?page={page}&size=1000&exclude_null=true", data=body, method="POST",
                                         headers={"Content-Type": "application/json", "x-api-key": key})
            with urllib.request.urlopen(req, timeout=300) as r:
                d = json.loads(r.read())
            rows += d["data"]
            if page * 1000 >= d["total"]:
                break
            page += 1
        cols = sorted({k for r in rows for k in r if k.startswith(table.lower() + "_")},
                      key=lambda k: (k.split("_")[1][0], int(k.split("_")[1][1:])))
        with open(os.path.join(RAW, f"ctpp_{table.lower()}_tract.csv"), "w", newline="") as f:
            w = csv.writer(f)
            w.writerow(["home_tract", "work_tract", "work_name"] + cols)
            for r in rows:
                w.writerow([r["origin_geoid"][-11:], r["destination_geoid"][-11:], r["destination_name"]]
                           + [num(r.get(c, 0)) for c in cols])
        print(f"ctpp {table}: {len(rows)} flows from Norfolk tracts (API total {d['total']})")


def main():
    if sys.argv[1:] == ["lime"]:
        return lime()
    if sys.argv[1:] == ["ctpp"]:
        return ctpp()
    if sys.argv[1:] == ["money"]:
        for t in ("b19013", "b25064", "b25003"):
            acs(t, {"bg": "1500000US"})
        return
    acs("b08141", {"tract": "1400000US"})
    acs("b08301", {"tract": "1400000US", "bg": "1500000US"})

    rows = []
    for part in ("main", "aux"):
        text = gzip.decompress(get(f"{LODES}od/va_od_{part}_JT01_2023.csv.gz")).decode()
        for r in csv.DictReader(io.StringIO(text)):
            if r["h_geocode"].startswith(NORFOLK) or r["w_geocode"].startswith(NORFOLK):
                rows.append((r["w_geocode"], r["h_geocode"], int(r["S000"]), part))
    with open(os.path.join(RAW, "lodes_od_2023.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["w_geocode", "h_geocode", "jobs", "file"])
        w.writerows(rows)
    print(f"lodes od pairs: {len(rows)}, jobs {sum(r[2] for r in rows)}")

    blocks = {b for r in rows for b in r[:2]}
    text = gzip.decompress(get(f"{LODES}va_xwalk.csv.gz")).decode()
    with open(os.path.join(RAW, "lodes_blocks.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["block", "lat", "lon"])
        n = 0
        for r in csv.DictReader(io.StringIO(text)):
            if r["tabblk2020"] in blocks:
                w.writerow([r["tabblk2020"], r["blklatdd"], r["blklondd"]])
                n += 1
    print(f"blocks with coordinates: {n} of {len(blocks)} (out-of-state homes have none here)")

    for name, layer in (("tracts", 8), ("block_groups", 10)):
        fc = arcgis(f"{TIGER}/{layer}", "GEOID,AREALAND,AREAWATER", True, where=f"STATE='51' AND COUNTY='710'")
        with open(os.path.join(RAW, f"census_{name}.geojson"), "w") as f:
            json.dump(fc, f)
        print(f"{name}: {len(fc['features'])}")


if __name__ == "__main__":
    main()
