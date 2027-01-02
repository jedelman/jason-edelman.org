"""Everything OpenStreetMap has drawn around the six neighborhoods (places.py), from the same file of Virginia fetch_whole.py reads.

    python3 scripts/places_osm.py raw/osm_va/virginia.osm.pbf      # from data/, needs pyosmium; writes raw/places/osm_PLACE.json, in meters from each middle
"""
import collections, json, os, sys, time
import osmium
sys.path.insert(0, "scripts")
from places import PLACES, BOX_M, K, KX, local
KEYS = osmium.filter.KeyFilter("building", "building:part", "highway", "amenity", "shop", "leisure", "natural", "landuse", "waterway", "water", "parking", "railway", "man_made", "addr:housenumber", "healthcare", "tourism", "barrier")
R = BOX_M + 200
SEA = ("coastline",)


def where(lat, lon):
    return [s for s, (la, lo) in PLACES.items() if abs((lat - la) * K) < R and abs((lon - lo) * KX) < R]


if __name__ == "__main__":
    t0 = time.time(); path = sys.argv[1]; F = osmium.FileProcessor; out = {s: dict(nodes=[], ways=[], rels=[]) for s in PLACES}; rel = []; members = set()
    for o in F(path, osmium.osm.RELATION).with_filter(KEYS):
        t = dict(o.tags)
        if t.get("type") in ("multipolygon", "boundary") or "building" in t: m = [(x.ref, x.role) for x in o.members if x.type == "w"]; rel.append((o.id, t, m)); members.update(r for r, _ in m)
    print(len(rel), "outlines", round(time.time() - t0), flush=True)
    for o in F(path, osmium.osm.NODE).with_filter(KEYS):
        for s in where(o.lat, o.lon): x, y = local(s, o.lon, o.lat); out[s]["nodes"].append(dict(id=o.id, tags=dict(o.tags), at=[round(x, 1), round(y, 1)]))
    print("points", round(time.time() - t0), flush=True); line = {}
    for o in F(path, osmium.osm.NODE | osmium.osm.WAY).with_locations().with_filter(osmium.filter.EntityFilter(osmium.osm.WAY)):
        mine = o.id in members; t = dict(o.tags) if len(o.tags) else {}
        if not (mine or t): continue
        g = [(n.lat, n.lon, n.ref) for n in o.nodes if n.location.valid()]
        if not g: continue
        hit = {s for la, lo, _ in (g[::8] + g[-1:] if len(g) < 200 else g) for s in where(la, lo)}
        if mine: line[o.id] = [(la, lo) for la, lo, _ in g]
        for s in hit if t else (): out[s]["ways"].append(dict(id=o.id, tags=t, ids=[r for *_, r in g], pts=[[round(q, 1) for q in local(s, lo, la)] for la, lo, _ in g]))
    for i, t, m in rel:
        for s in PLACES:
            if any(s in where(*p) for r, _ in m for p in line.get(r, [])[::5]): out[s]["rels"].append(dict(id=i, tags=t, parts=[dict(role=role, pts=[[round(q, 1) for q in local(s, lo, la)] for la, lo in line[r]]) for r, role in m if r in line]))
    os.makedirs("raw/places", exist_ok=True)
    for s, v in out.items(): json.dump(v, open(f"raw/places/osm_{s}.json", "w")); print(s, {k: len(q) for k, q in v.items()}, collections.Counter(w["tags"].get("building") for w in v["ways"] if "building" in w["tags"]).most_common(5))
    print(round(time.time() - t0), "s")
