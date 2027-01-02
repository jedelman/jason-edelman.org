"""Where you can see a general doctor in the region, as places: from the federal registry of providers.

OpenStreetMap's "doctors" and "clinics" here include dialysis centers, imaging offices and physical therapists, and miss most family practices. The registry (NPPES, asked
through its public search) lists every provider with a kind and an address. A place counts if the registry has, at one street address:
  two or more people who see anyone for anything: general doctors (family, internal or general practice) and family nurse practitioners, or
  one of them and a registered practice or clinic, or
  a clinic registered for primary care, urgent care or community health.
Addresses are placed on the map with the Census Bureau's geocoder; the ones it can't place are left out. Only the places are written, never a name or an address.

    python3 scripts/doctor_places.py      # from data/, a few minutes; writes output/doctor_places.json
"""
import collections, concurrent.futures as cf, csv, gzip, io, json, math, os, re, subprocess, time, urllib.parse
DOCTOR = {"207Q00000X", "207R00000X", "208D00000X", "363LF0000X", "363LP2300X"}; PLAIN = "261Q00000X"; CLINIC = {"261QP2300X", "261QU0200X", "261QF0400X", "261QC1500X", "261QR1300X", "261QP0904X", "261QP0905X"}
ASK = [("NPI-1", "Family Medicine"), ("NPI-1", "Internal Medicine"), ("NPI-1", "General Practice"), ("NPI-1", "Nurse Practitioner"), ("NPI-2", "Nurse Practitioner"), ("NPI-2", "Family Medicine"), ("NPI-2", "Internal Medicine"), ("NPI-2", "General Practice"), ("NPI-2", "Clinic/Center")]
COUNTIES = {"51700", "51650", "51740", "51710", "51550", "51810", "51800", "51735", "51199", "51095", "51830", "51093"}


def ask(job):
    z, kind, what = job; out = []
    for skip in range(0, 1200, 200):
        u = "https://npiregistry.cms.hhs.gov/api/?" + urllib.parse.urlencode(dict(version="2.1", postal_code=z + "*", enumeration_type=kind, taxonomy_description=what, address_purpose="LOCATION", limit=200, skip=skip))
        for n in range(4):
            r = subprocess.run(["curl", "-s", "-m", "40", "-A", "research-fetch/0.1", u], capture_output=True, text=True).stdout
            try: r = json.loads(r)["results"]; break
            except Exception: time.sleep(1 + 2 * n); r = None
        if r is None: raise SystemExit(f"no answer for {z} {what}")
        out += r
        if len(r) < 200: break
    return out


def street(a): return re.sub(r"\s+(STE|SUITE|UNIT|BLDG|BUILDING|FL|FLOOR|RM|ROOM|DEPT|#).*$", "", a.upper().strip(" .,"))


if __name__ == "__main__":
    zips = sorted({r["zcta"] for r in csv.DictReader(io.TextIOWrapper(gzip.open("raw/lodes24/va_xwalk.csv.gz"))) if r["cty"] in COUNTIES and r["zcta"] and r["zcta"] != "99999"}); t0 = time.time()
    with cf.ThreadPoolExecutor(6) as P: got = [r for v in P.map(ask, [(z, *a) for z in zips for a in ASK]) for r in v]
    seen = {}; at = collections.defaultdict(lambda: dict(doctors=0, practices=0, clinics=0))
    for r in got:
        if r["number"] in seen: continue
        seen[r["number"]] = 1; main = next((t["code"] for t in r["taxonomies"] if t["primary"]), None); a = next((a for a in r["addresses"] if a["address_purpose"] == "LOCATION"), None)
        if not a or a["state"] != "VA" or a["postal_code"][:5] not in zips or r["basic"].get("status") != "A": continue
        k = (street(a["address_1"]), a["city"], a["postal_code"][:5])
        if main in DOCTOR: at[k]["doctors" if r["enumeration_type"] == "NPI-1" else "practices"] += 1
        elif main == PLAIN: at[k]["practices"] += 1
        elif main in CLINIC and r["enumeration_type"] == "NPI-2": at[k]["clinics"] += 1
    K = list(at); print(len(zips), "ZIPs,", len(seen), "providers,", len(K), "addresses;", round(time.time() - t0), "s", flush=True); spot = {}
    for when in ("Public_AR_Current", "Public_AR_Census2020"):              # the newest street file, then 2020's for what it misses
        out = io.StringIO(); w = csv.writer(out); [w.writerow([i, *k[:2], "VA", k[2]]) for i, k in enumerate(K) if k not in spot]
        g = subprocess.run(["curl", "-s", "-m", "280", "-A", "research-fetch/0.1", "-F", "addressFile=@-;filename=a.csv", "-F", "benchmark=" + when, "https://geocoding.geo.census.gov/geocoder/locations/addressbatch"], input=out.getvalue(), capture_output=True, text=True).stdout
        for q in csv.reader(io.StringIO(g)):
            if len(q) > 5 and q[2] == "Match": lo, la = map(float, q[5].split(",")); spot[K[int(q[0])]] = (la, lo)
    good = lambda v: v["doctors"] > 1 or v["doctors"] and v["practices"] or v["clinics"]
    for k in K:                                                             # then OpenStreetMap's search, for the few big enough to count that neither has
        if k in spot or not good(at[k]) or not k[0][:1].isdigit(): continue
        u = "https://nominatim.openstreetmap.org/search?" + urllib.parse.urlencode(dict(street=k[0], city="Virginia Beach" if k[1] == "VA BEACH" else k[1], state="Virginia", postalcode=k[2], format="json", limit=1)); time.sleep(1.1)
        try: q = json.loads(subprocess.run(["curl", "-s", "-m", "20", "-A", "research-fetch/0.1", u], capture_output=True, text=True).stdout); spot[k] = (float(q[0]["lat"]), float(q[0]["lon"])) if q and q[0].get("addresstype") not in ("road", "postcode", "city") else None
        except Exception: pass
    spot = {k: v for k, v in spot.items() if v}; groups = []                  # one address is often written two ways, so what counts is the spot: everything within 30 m
    for k, (la, lo) in spot.items():
        g = next((g for g in groups if math.hypot((g[0] - la) * 111195, (g[1] - lo) * 88921) <= 30), None)
        if g is None: g = [la, lo, collections.Counter()]; groups.append(g)
        g[2].update(at[k])
    places = [dict(lat=round(la, 6), lon=round(lo, 6)) for la, lo, v in groups if good(v)]; miss = [k for k in K if k not in spot]
    os.makedirs("raw/places", exist_ok=True); json.dump(miss, open("raw/places/doctors_lost.json", "w"))      # addresses stay out of the repo
    res = dict(what="Places in the region with a general doctor or family nurse practitioner, or a primary care, urgent care or community clinic. See doctor_places.py.", addresses=len(K), not_placed=len(miss), not_placed_that_would_count=sum(bool(good(at[k])) for k in miss), places=len(places), list=places)
    json.dump(res, open("output/doctor_places.json", "w"), indent=1); print({k: v for k, v in res.items() if k != "list"}, round(time.time() - t0), "s")
