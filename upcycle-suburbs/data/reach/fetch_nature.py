"""Saturday destinations for Hampton Roads: the beaches and the big wild places, from OpenStreetMap (Overpass mirror).
Needs shapely.
Usage: python3 -I fetch_nature.py OUT_JSON
beach: natural=beach. wild: nature reserves, protected areas, national and state parks, and parks of 1 km2 (247 acres)
or more, open to the public. Each place is its boundary, densified to points ~100 m apart (a trip ends at the edge)."""
import json, sys, os, time, math, urllib.request, urllib.parse
OUT = sys.argv[1]
URL = os.environ.get("OVERPASS", "https://maps.mail.ru/osm/tools/overpass/api/interpreter")
BB = "36.50,-76.80,37.30,-75.85"          # the six cities with room to the Outer Banks line, the Dismal Swamp and the York
def q(sel): return f'[out:json][timeout:300];({"".join(f"{t}[{sel}]({BB});" for t in ("way", "relation"))});out geom;'
Q = {"beach": [q('"natural"="beach"')],
     "wild": [q('"leisure"="nature_reserve"'), q('"boundary"~"^(protected_area|national_park)$"'), q('"leisure"="park"')]}
def run(q):
    for a in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(URL, data=urllib.parse.urlencode({"data": q}).encode()), timeout=400) as r:
                return json.load(r)
        except Exception as e:
            print("retry", a, e, file=sys.stderr); time.sleep(20 * (a + 1))
    raise SystemExit("overpass failed")
def rings(e):
    if e["type"] == "way": return [e.get("geometry", [])]
    return [m["geometry"] for m in e.get("members", []) if m.get("type") == "way" and "geometry" in m and m.get("role") != "inner"]
def area_km2(rs):
    """Area of the polygons the rings close into (a relation's member ways are stitched first), on a local projection."""
    from shapely.geometry import LineString
    from shapely.ops import polygonize, unary_union
    la0 = rs[0][0]["lat"]; k = 111.195 * math.cos(math.radians(la0))
    lines = [LineString([(p["lon"] * k, p["lat"] * 111.195) for p in g]) for g in rs if len(g) > 1]
    return sum(pg.area for pg in polygonize(unary_union(lines))) if lines else 0.0
def densify(rs, step=100):
    pts = set()
    for g in rs:
        for a, b in zip(g, g[1:]):
            d = math.hypot((a["lat"] - b["lat"]) * 111195, (a["lon"] - b["lon"]) * 111195 * math.cos(math.radians(a["lat"])))
            n = max(1, int(d // step))
            for i in range(n): pts.add((round(a["lat"] + (b["lat"] - a["lat"]) * i / n, 5), round(a["lon"] + (b["lon"] - a["lon"]) * i / n, 5)))
    return sorted(pts)
CLOSED = {"private", "no", "military"}
out = {"bbox": BB}
for k, q in Q.items():
    elems, seen = [], set()
    for i, qq in enumerate(q):
        cache = f"{OUT}.{k}{i}.v2.raw.json"
        j = json.load(open(cache)) if os.path.exists(cache) else run(qq)
        json.dump(j, open(cache, "w"))
        for e in j["elements"]:
            if (e["type"], e["id"]) not in seen: seen.add((e["type"], e["id"])); elems.append(e)
    places = []
    for e in elems:
        t = e.get("tags", {})
        if t.get("access") in CLOSED or t.get("landuse") == "military" or "military" in t.get("protect_class", ""): continue
        rs = [g for g in rings(e) if g]
        if not rs: continue
        a = area_km2(rs)
        if k == "wild":
            # a named place of 1 km2 or more; not a historic district or other cultural designation (protect_class 22+)
            nm = t.get("name", "")
            cultural = t.get("protect_class", "").isdigit() and int(t["protect_class"]) >= 22
            if a < 1.0 or not nm or cultural or "historic" in nm.lower() or "golf" in nm.lower(): continue
        pts = densify(rs)
        if pts: places.append({"name": t.get("name", ""), "km2": round(a, 2), "tags": {x: t[x] for x in ("leisure", "natural", "boundary", "protect_class", "access", "operator") if x in t}, "pts": pts})
    out[k] = places
    print(k, len(places), sum(len(p["pts"]) for p in places), file=sys.stderr)
json.dump(out, open(OUT, "w"))
