"""Public services and the car economy in both twin frames, from OpenStreetMap (one Overpass query per frame).

The twin POI fetch (fetch_twin.py) took shops, food, banks and offices but not fire stations, police, hospitals,
schools, filling stations or car washes. This adds them, for "what would move" (unsprawl_spectra.py).

    python3 data/scripts/fetch_services.py          # writes data/raw/twin/osm/svc_{hr,bcn}.json
"""
import json, os, sys, time, urllib.parse, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import twin

RAW = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "raw", "twin", "osm")
OVERPASS = os.environ.get("OVERPASS", "https://maps.mail.ru/osm/tools/overpass/api/interpreter")
AMENITY = ("fire_station|police|hospital|clinic|doctors|dentist|school|kindergarten|childcare|college|university|"
           "fuel|car_wash|parking|place_of_worship|library|community_centre|townhall|courthouse|social_facility")

for key, f in twin.FRAMES.items():
    path = os.path.join(RAW, f"svc_{key}.json")
    if os.path.exists(path):
        print(key, "cached"); continue
    s, w, n, e = twin.bbox(f, pad_km=0.6)
    bb = f"{s:.5f},{w:.5f},{n:.5f},{e:.5f}"
    q = f'[out:json][timeout:600];nwr["amenity"~"^({AMENITY})$"]({bb});out center tags;'
    for i in range(8):
        try:
            r = urllib.request.urlopen(OVERPASS, data=urllib.parse.urlencode({"data": q}).encode(), timeout=700).read()
            J = json.loads(r)
            if J.get("remark") and "error" in J["remark"]:
                raise RuntimeError(J["remark"])
            json.dump(J, open(path, "w"))
            print(key, len(J["elements"]), "elements"); break
        except Exception as ex:
            print("retry", key, str(ex)[:100], flush=True); time.sleep(15 * (i + 1))
    else:
        raise SystemExit(f"failed: {key}")
