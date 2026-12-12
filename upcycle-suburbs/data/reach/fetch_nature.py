"""Saturday destinations for Hampton Roads: the beaches and the big wild places, from OpenStreetMap (Overpass mirror).
Needs shapely.
Usage: python3 -I fetch_nature.py OUT_JSON
beach: natural=beach of half a hectare or more, or named. wild: nature reserves, protected areas, national and state
parks, and parks of 1 km2 (247 acres) or more, open to the public. Each place is its boundary, densified to points
~100 m apart (a trip ends at the edge). Ground on a military installation (Census TIGER 2023, raw/tiger_mil) is
left out: OpenStreetMap rarely tags a base's beach as closed. Outlines that overlap (a park mapped twice, a refuge and
the reserve inside it) are merged into one place, so no acre counts twice.
Also writes "green": the area of every open park and reserve of any size, merged, in the download box, in the model's
frame (scripts/twin.py) and in the seven cities (raw/tiger block groups). An outline's inner waters count as its area."""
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
LAT0, LON0 = 36.90, -76.22                           # the model frame's centre and projection (scripts/twin.py)
KX, KY = 111.32 * math.cos(math.radians(LAT0)), 110.57
CITIES = {"710", "810", "550", "740", "800", "650", "700"}   # Norfolk, Va Beach, Chesapeake, Portsmouth, Suffolk, Hampton, Newport News
CLOSED = {"private", "no", "military"}
def rings(e):
    if e["type"] == "way": return [e.get("geometry", [])]
    return [m["geometry"] for m in e.get("members", []) if m.get("type") == "way" and "geometry" in m and m.get("role") != "inner"]
def poly_of(rs):
    """The ground the rings close into (a relation's member ways are stitched first), in km on the frame's projection."""
    from shapely.geometry import LineString
    from shapely.ops import polygonize, unary_union
    lines = [LineString([(p["lon"] * KX, p["lat"] * KY) for p in g]) for g in rs if len(g) > 1]
    return unary_union(list(polygonize(unary_union(lines)))) if lines else None
def densify(rs, step=100):
    pts = set()
    for g in rs:
        for a, b in zip(g, g[1:]):
            d = math.hypot((a["lat"] - b["lat"]) * 111195, (a["lon"] - b["lon"]) * 111195 * math.cos(math.radians(a["lat"])))
            n = max(1, int(d // step))
            for i in range(n): pts.add((round(a["lat"] + (b["lat"] - a["lat"]) * i / n, 5), round(a["lon"] + (b["lon"] - a["lon"]) * i / n, 5)))
    return sorted(pts)
def km(geom):
    from shapely.affinity import scale
    return scale(geom, xfact=KX, yfact=KY, origin=(0, 0))
def shapes(path, keep=lambda rec: True):
    import shapefile
    from shapely.geometry import shape, box
    from shapely.ops import unary_union
    s_, w_, n_, e_ = map(float, BB.split(",")); frame = box(w_, s_, e_, n_)
    r = shapefile.Reader(path)
    return km(unary_union([shape(x.shape.__geo_interface__) for x in r.iterShapeRecords()
                           if box(*x.shape.bbox).intersects(frame) and keep(x.record)]).buffer(0))
HERE = os.path.dirname(os.path.abspath(__file__))
BASES = shapes(os.path.join(HERE, "..", "raw", "tiger_mil", "tl_2023_us_mil.shp"))
SEVEN = shapes(os.path.join(HERE, "..", "raw", "tiger", "cb_2023_51_bg_500k.shp"), lambda rec: rec["COUNTYFP"] in CITIES)
def off_base(pts):
    from shapely.geometry import Point
    from shapely.prepared import prep
    B = prep(BASES)
    return [p for p in pts if not B.contains(Point(p[1] * KX, p[0] * KY))]
def merge(places):
    """Places whose ground overlaps by a twentieth of the smaller become one: the union's area, the largest one's name."""
    from shapely.ops import unary_union
    par = list(range(len(places)))
    def find(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    for i, a in enumerate(places):
        for j in range(i):
            b = places[j]
            if a["poly"].intersects(b["poly"]) and a["poly"].intersection(b["poly"]).area > 0.05 * min(a["poly"].area, b["poly"].area):
                par[find(i)] = find(j)
    groups = {}
    for i, pl in enumerate(places): groups.setdefault(find(i), []).append(pl)
    out = []
    for g in groups.values():
        big = max(g, key=lambda pl: pl["poly"].area); u = unary_union([pl["poly"] for pl in g])
        out.append({"name": big["name"], "km2": round(u.area, 3), "tags": big["tags"], "merged": len(g),
                    "pts": sorted(set(pt for pl in g for pt in pl["pts"])), "poly": u})
    return sorted(out, key=lambda pl: -pl["km2"])
out = {"bbox": BB}
green = []
for k, q in Q.items():
    elems, seen = [], set()
    for i, qq in enumerate(q):
        cache = f"{OUT}.{k}{i}.v2.raw.json"
        j = json.load(open(cache)) if os.path.exists(cache) else run(qq)
        json.dump(j, open(cache, "w"))
        for e in j["elements"]:
            if (e["type"], e["id"]) not in seen: seen.add((e["type"], e["id"])); elems.append(e)
    places, dropped = [], 0
    for e in elems:
        t = e.get("tags", {})
        if t.get("access") in CLOSED or t.get("landuse") == "military" or "military" in t.get("protect_class", ""): continue
        rs = [g for g in rings(e) if g]
        pg = poly_of(rs) if rs else None
        if pg is None or pg.is_empty: continue
        pg = pg.buffer(0).difference(BASES); a = pg.area
        if a <= 0: continue
        nm = t.get("name", "")
        if k == "beach" and a < 0.005 and not nm: continue      # a strip under half a hectare with no name
        if k == "wild":
            # not a historic district or other cultural designation (protect_class 22+), not a golf course
            cultural = t.get("protect_class", "").isdigit() and int(t["protect_class"]) >= 22
            if cultural or "historic" in nm.lower() or "golf" in nm.lower(): continue
            if nm or t.get("leisure") == "park": green.append(pg)   # every open park and reserve, any size, for the totals
            if a < 1.0 or not nm: continue                      # a destination: named, 1 km2 or more
        allp = densify(rs); pts = off_base(allp); dropped += len(allp) - len(pts)
        if pts: places.append({"name": nm, "poly": pg, "pts": pts,
                               "tags": {x: t[x] for x in ("leisure", "natural", "boundary", "protect_class", "access", "operator") if x in t}})
    places = merge(places)
    if k == "wild":                                             # the largest places' ground inside the seven cities
        big = sorted(((pl["name"], pl["poly"].intersection(SEVEN).area) for pl in places), key=lambda t: -t[1])[:6]
    for pl in places: del pl["poly"]
    out[k] = places
    print(k, len(places), "places,", sum(len(p["pts"]) for p in places), "points,", round(sum(p["km2"] for p in places), 1), "km2;",
          dropped, "points on bases dropped", file=sys.stderr)
from shapely.geometry import box
from shapely.ops import unary_union
G = unary_union(green)
FRAME = box(LON0 * KX - 22, LAT0 * KY - 18, LON0 * KX + 22, LAT0 * KY + 18)     # 44 x 36 km
out["green"] = {"outlines": len(green), "km2_box": round(G.area, 1), "km2_frame": round(G.intersection(FRAME).area, 1),
                "km2_seven_cities": round(G.intersection(SEVEN).area, 1), "seven_cities_land_km2": round(SEVEN.area, 1),
                "largest_in_seven_cities": [[n, round(a, 1)] for n, a in big]}
print("green", out["green"], file=sys.stderr)
json.dump(out, open(OUT, "w"))
