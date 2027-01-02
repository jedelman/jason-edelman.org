"""What OpenStreetMap holds on the ground the bus map was missing: the rest of the seven cities, and York County, Poquoson, James City County and Williamsburg.

The first study's box was 44 by 36 km around the harbor, and its tiles came one request at a time from a public server. This takes the rest of the region from one file
of all Virginia, and keeps the same things by the same rules, in the same shape: shops and offices, industrial and military land (fetch_twin.py's), streets of the kinds
streets.py reads (bikeweek/fetch_osm.py's), and the week's places (fetch_dest.py's). Inside the first box everything stays as it was saved in December, because
everything on the site was measured with it. Around it, the places are the ones on the map the day the file was made.

    curl -L -o raw/osm_va/virginia.osm.pbf https://download.openstreetmap.fr/extracts/north-america/us-south/virginia-latest.osm.pbf      # from data/; 470 MB
    python3 reach/fetch_whole.py raw/osm_va/virginia.osm.pbf      # needs pyosmium; writes raw/twin/osm/*_w.json, raw/whole/osm/w.json and raw/reach/dest/whole.json
"""
import json, math, os, re, sys, time
import osmium
HERE = os.path.dirname(os.path.abspath(__file__)); DATA = os.path.normpath(os.path.join(HERE, "..")); sys.path.insert(0, os.path.join(DATA, "scripts")); os.chdir(DATA)
from fetch_twin import POI_AMENITY
S, N, W, E = 36.50, 37.60, -77.05, -75.88                                      # the whole region (twin.py's "whole" ground), with room around it
ROADS = set("motorway motorway_link trunk trunk_link primary primary_link secondary secondary_link tertiary tertiary_link unclassified residential living_street".split())
AMEN = set(POI_AMENITY.split("|")); IND = {"industrial", "port", "railway", "military"}; BUS = re.compile("Greyhound|Megabus|FlixBus|Peter Pan|Trailways", re.I)
CLOSED = {"the old Newport News station, whose trains moved to Bland Boulevard in August 2024": (37.0225, -76.4516)}            # still on the map: left out of the ways out of town
open_still = lambda la, lo: all(math.hypot((la - a) * 111195, (lo - b) * 88800) > 300 for a, b in CLOSED.values())
WEEK = dict(grocery=lambda t: t.get("shop") == "supermarket", pharmacy=lambda t: "pharmacy" in (t.get("amenity"), t.get("healthcare")), clinic=lambda t: t.get("amenity") in ("hospital", "clinic") or t.get("healthcare") in ("hospital", "clinic"),
            library=lambda t: t.get("amenity") == "library", worship=lambda t: t.get("amenity") == "place_of_worship", childcare=lambda t: t.get("amenity") in ("childcare", "kindergarten"), school=lambda t: t.get("amenity") == "school",
            travel=lambda t: t.get("aeroway") == "aerodrome" and "iata" in t or t.get("railway") == "station" and "Amtrak" in t.get("operator", "") + t.get("network", "") or t.get("amenity") == "bus_station" and bool(BUS.search(t.get("operator", "") + " " + t.get("name", ""))))
poi = lambda t: "shop" in t or t.get("amenity") in AMEN or "office" in t
land = lambda t: t.get("landuse") in IND or "military" in t
park = lambda t: t.get("leisure") == "park"
want = lambda t: poi(t) or land(t) or park(t) or t.get("highway") in ROADS or any(f(t) for f in WEEK.values())
KEYS = osmium.filter.KeyFilter("shop", "amenity", "office", "landuse", "military", "leisure", "highway", "healthcare", "aeroway", "railway")
inside = lambda la, lo: S <= la <= N and W <= lo <= E


def read(path):
    """Everything wanted, as Overpass would hand it over: points with a place, ways and outlines with their corners."""
    t0 = time.time(); F = osmium.FileProcessor; rel, members, out = [], set(), []
    for o in F(path, osmium.osm.RELATION).with_filter(KEYS):
        t = dict(o.tags)
        if want(t): m = [(x.ref, x.role) for x in o.members if x.type == "w"]; rel.append((o.id, t, m)); members.update(r for r, _ in m)
    print(len(rel), "outlines", round(time.time() - t0), "s", flush=True)
    for o in F(path, osmium.osm.NODE).with_filter(KEYS):
        if inside(o.lat, o.lon) and want(t := dict(o.tags)): out.append(dict(type="node", id=o.id, lat=o.lat, lon=o.lon, tags=t))
    print(len(out), "points", round(time.time() - t0), "s", flush=True)
    shape = lambda o: [dict(lat=round(n.lat, 7), lon=round(n.lon, 7)) for n in o.nodes if n.location.valid()]; line = {}
    for o in F(path, osmium.osm.NODE | osmium.osm.WAY).with_locations().with_filter(osmium.filter.EntityFilter(osmium.osm.WAY)):
        mine = o.id in members; t = dict(o.tags) if len(o.tags) else {}
        if not (mine or t and want(t)): continue
        g = shape(o)
        if not g or not any(inside(p["lat"], p["lon"]) for p in g): continue
        if mine: line[o.id] = g
        if t and want(t): out.append(dict(type="way", id=o.id, tags=t, geometry=g, nodes=[n.ref for n in o.nodes if n.location.valid()]))
    for i, t, m in rel:
        g = [dict(type="way", ref=r, role=role, geometry=line[r]) for r, role in m if r in line]
        if g: out.append(dict(type="relation", id=i, tags=t, members=g))
    print(len(out), "in all", round(time.time() - t0), "s", flush=True); return out


def middle(e):
    """Overpass's center: the middle of a shape's box."""
    if e["type"] == "node": return e["lat"], e["lon"]
    g = e.get("geometry") or [p for m in e["members"] for p in m["geometry"]]; la, lo = [p["lat"] for p in g], [p["lon"] for p in g]; return (min(la) + max(la)) / 2, (min(lo) + max(lo)) / 2


if __name__ == "__main__":
    X = read(sys.argv[1]); os.makedirs("raw/whole/osm", exist_ok=True); dump = lambda f, e: (json.dump(dict(elements=e), open(f, "w")), print(f, len(e)))
    def point(e): la, lo = middle(e); return dict(type=e["type"], id=e["id"], tags=e["tags"], **(dict(lat=la, lon=lo) if e["type"] == "node" else dict(center=dict(lat=la, lon=lo))))
    dump("raw/twin/osm/poi_w.json", [point(e) for e in X if poi(e["tags"])]); dump("raw/twin/osm/lu_w.json", [e for e in X if e["type"] != "node" and land(e["tags"])])
    dump("raw/whole/osm/w.json", [e for e in X if e["type"] == "way" and e["tags"].get("highway") in ROADS])
    old = json.load(open("raw/reach/dest/51710.json")) if os.path.exists("raw/reach/dest/51710.json") else dict({k: [] for k in WEEK}, park=[], bbox="0,0,0,0")      # without December's file, everything comes from this one
    s, w, n, e_ = map(float, old["bbox"].split(",")); had = lambda la, lo: s <= la <= n and w <= lo <= e_; out = dict(bbox=f"{S},{W},{N},{E}", fips="whole")
    keep = ("shop", "amenity", "healthcare", "aeroway", "iata", "railway", "operator")
    for k, f in WEEK.items():
        near = [(middle(e), e["tags"]) for e in X if f(e["tags"])]; near = [q for q in near if k != "travel" or open_still(*q[0])]; new = [dict(lat=round(la, 6), lon=round(lo, 6), name=t.get("name", ""), t={q: t[q] for q in keep if q in t}) for (la, lo), t in near if not had(la, lo)]
        out[k] = [p for p in old[k] if k != "travel" or open_still(p["lat"], p["lon"])] + new; print(f"{k:10} {len(old[k]):5} in the old box, and the new file has {sum(had(*q) for q, _ in near):5} there; {len(new)} around it")
    parks = []
    for e in X:
        if not park(e["tags"]) or e["type"] == "node": continue
        pts = set()
        for g in ([e["geometry"]] if e["type"] == "way" else [m["geometry"] for m in e["members"]]):
            for a, b in zip(g, g[1:]):
                d = math.hypot((a["lat"] - b["lat"]) * 111195, (a["lon"] - b["lon"]) * 111195 * math.cos(math.radians(a["lat"]))); k = max(1, int(d // 50)); pts |= {(round(a["lat"] + (b["lat"] - a["lat"]) * i / k, 5), round(a["lon"] + (b["lon"] - a["lon"]) * i / k, 5)) for i in range(k)}
        if pts and not all(had(*q) for q in pts): parks.append(dict(name=e["tags"].get("name", ""), pts=sorted(pts)))
    out["park"] = old["park"] + parks; print("parks", len(old["park"]), "and", len(parks)); json.dump(out, open("raw/reach/dest/whole.json", "w"))
