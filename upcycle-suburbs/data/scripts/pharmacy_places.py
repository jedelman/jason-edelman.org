"""Every pharmacy counter a person can walk up to in the region, as a place: the counters inside supermarkets too.

The week's test (reach/reach.py) takes its pharmacies from OpenStreetMap, which has 96 here and leaves out the counters inside supermarkets and big
stores. density_pharmacies.py already settled the full list: walk-in numbers on Medicare's November 2026 drug-plan networks, checked against the federal
provider registry. This puts the local ones on the map by the address each gives the registry, using the Census Bureau's geocoder. Any the geocoder can't
place are left out. Counters within 30 meters that share a kind are one place. Only the place and the kind are written, not the name.

    python3 scripts/pharmacy_places.py VA_ROWS.csv     # from data/; VA_ROWS: the registry's header line, then its Virginia pharmacy rows; writes output/pharmacy_places.json
"""
import csv, io, json, math, os, re, subprocess, sys
from collections import Counter
sys.path.insert(0, "scripts")
import density_pharmacies as D

if __name__ == "__main__":
    b = json.load(open("output/reach_u/inplace_today.json"))["bg"]; box = (min(o["lat"] for o in b) - .03, max(o["lat"] for o in b) + .03, min(o["lon"] for o in b) - .03, max(o["lon"] for o in b) + .03)
    reg, nets = D.load(); rows = D.classify(reg, nets["2026-11"]); walk = {n: r["kind"] for n, r in rows.items() if r["walk_in"]}
    R = list(csv.DictReader(open(sys.argv[1]))); at = "Provider First Line Business Practice Location Address"; zc = "Provider Business Practice Location Address Postal Code"; ci = "Provider Business Practice Location Address City Name"
    here = [r for r in R if r["NPI"] in walk and re.match(r"23[3-7]|230", r[zc])]; out = io.StringIO(); w = csv.writer(out)
    for r in here: w.writerow([r["NPI"], re.sub(r"\s+(STE|SUITE|UNIT|BLDG|#).*$", "", r[at], flags=re.I), r[ci], "VA", r[zc][:5]])
    got = subprocess.run(["curl", "-s", "-m", "100", "-A", "research-fetch/0.1", "-F", "addressFile=@-;filename=a.csv", "-F", "benchmark=Public_AR_Current", "https://geocoding.geo.census.gov/geocoder/locations/addressbatch"], input=out.getvalue(), capture_output=True, text=True).stdout
    G = {q[0]: q for q in csv.reader(io.StringIO(got)) if len(q) > 2}; places, lost = [], 0
    for r in here:
        q = G.get(r["NPI"])
        if not q or q[2] != "Match": lost += 1; continue
        lo, la = map(float, q[5].split(","))
        if not (box[0] <= la <= box[1] and box[2] <= lo <= box[3]): continue
        k = walk[r["NPI"]]
        if all(p["kind"] != k or math.hypot((p["lat"] - la) * 111195, (p["lon"] - lo) * 88921) > 30 for p in places): places.append(dict(lat=round(la, 6), lon=round(lo, 6), kind=k))
    osm = [p for p in json.load(open("raw/reach/dest/51710.json"))["pharmacy"] if box[0] <= p["lat"] <= box[1] and box[2] <= p["lon"] <= box[3]]
    near = lambda p, Q, m: any(math.hypot((p["lat"] - q["lat"]) * 111195, (p["lon"] - q["lon"]) * 88921) < m for q in Q)
    res = dict(what="Walk-in pharmacy counters in the region, November 2026. See pharmacy_places.py.", found=len(here), not_placed=lost, places=len(places), kinds=dict(Counter(p["kind"] for p in places)),
               on_openstreetmap=dict(places=len(osm), with_a_registry_counter_within_250_m=sum(near(p, places, 250) for p in osm)), registry_counters_with_none_on_openstreetmap_within_250_m=sum(not near(p, osm, 250) for p in places), list=places)
    json.dump(res, open("output/pharmacy_places.json", "w"), indent=1); print({k: v for k, v in res.items() if k != "list"})
