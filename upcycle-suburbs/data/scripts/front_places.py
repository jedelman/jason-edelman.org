"""The neighborhoods the front page draws, one file each: ../front/places/PLACE.json, the empty mall (mall.json), and the six side by side (six.json).

    python3 scripts/front_places.py [PLACE ...] [mall] # from data/, after places_osm, places_heights, places_canopy and places_week; half a minute for all

Measured: buildings, streets, paths, driveways, parking, parks and water (OpenStreetMap); building heights where Overture has one; trees from Meta and WRI's canopy map;
today's bus lines (Hampton Roads Transit's, Suffolk's and Williamsburg's) and the new map's (reach/from_lines.py); how many of the week's eight places each home can reach
(places_week.py); children aged 5 to 14, cars and renters by census block group (American Community Survey, 2019 to 2023).
Placed by us: who's in which house on a block, which child is where, where each car is parked (as many as the homes have), a driveway beside a house where the map has none,
the games, roof shapes, and a typical height where nobody has measured one. Streets are as wide as their kind usually is.
Homes on the shopping centers are blocks that mark a place; their number comes from the in-place plan (upcycle_in_place.py).

Meters east and north of each place's middle (scripts/places.py); "at" says where that is from the region's own zero.
"""
import collections, csv, io, json, math, os, re, sys, zipfile
import numpy as np, scipy.ndimage as ndi, shapely
from shapely.geometry import LineString, Point, Polygon, box, shape
from shapely.ops import polygonize, unary_union
from shapely.prepared import prep
from shapely.strtree import STRtree
sys.path[:0] = ["scripts", "reach"]
import places_week as W, streets as ST
from places import PLACES, K, KX, WALK_M, local, lonlat

NAME = {"charlestowne": "Charlestowne", "hodges-manor": "Hodges Manor", "east-beach": "East Beach", "ghent": "Ghent", "downtown": "Downtown Norfolk", "smithfield": "Smithfield"}
ZERO = (-76.217729, 36.85474)                                            # the region drawing's zero (front_page.py)
HALF = 1290.0; FRAME = box(-HALF, -HALF, HALF, HALF); FIVE_MIN = 300 * 1.34 / 1.3
WIDE = {"motorway": 13, "trunk": 11, "primary": 10.5, "secondary": 10, "tertiary": 10, "unclassified": 8.5, "residential": 8.5, "living_street": 7.5, "motorway_link": 7, "trunk_link": 7, "primary_link": 7, "secondary_link": 7, "tertiary_link": 7, "pedestrian": 6, "service": 5}
FAST, SMALL = {"motorway", "trunk", "primary", "secondary", "motorway_link", "trunk_link", "primary_link", "secondary_link"}, {"residential", "living_street"}
# New neighbors on the commercial ground inside each circle, four floors, from the in-place plan's layout. Its population grid (European Commission, GHSL) has been offline since January 1, so these
# are the figures it gave before; the plan's dots in ../front/region.json (one for 100 people) add up to the same: 5,000, 3,300, 0, 4,000, 6,000. Smithfield's county isn't in that file.
NEWCOMERS = {"charlestowne": 5054, "hodges-manor": 3309, "east-beach": 0, "ghent": 4000, "downtown": 5900, "smithfield": 853}
MALL_AT = (1070.4, -238.9)                                               # the proposal's zero, from the region's: its outline fitted to its lots (99.1% overlap)

flat = lambda ring, q=10: [round(v * q) / q if q > 1 else round(v) for p in list(ring.coords)[:-1] for v in p]
line = lambda l, q=10: [round(v * q) / q for p in l.coords for v in p]
polys = lambda g: [p for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon" and p.area > 1] if not g.is_empty else []
rings = lambda g, q=10: [[flat(p.exterior, q)] + [flat(h, q) for h in p.interiors if Polygon(h).area > 2] for p in polys(g)]
strings = lambda g: [l for l in getattr(g, "geoms", [g]) if l.geom_type == "LineString" and l.length > 1]
fix = lambda pts: shapely.make_valid(Polygon(pts)) if len(pts) > 3 else Polygon()


def areas(Q, want):
    """Every mapped area whose tags pass, holes cut out, inside the frame."""
    out = [fix(w["pts"]) for w in Q["ways"] if want(w["tags"]) and w["pts"][0] == w["pts"][-1]]
    for r in Q["rels"]:
        if not want(r["tags"]): continue
        o = [list(polygonize(unary_union([LineString(p["pts"]) for p in r["parts"] if (p["role"] or "outer") == role and len(p["pts"]) > 1]))) for role in ("outer", "inner")]
        if o[0]: out.append(unary_union(o[0]).difference(unary_union(o[1])) if o[1] else unary_union(o[0]))
    return [g for g in (a.intersection(FRAME) for a in out) if not g.is_empty]


def sea(Q, dry):
    """Open water whose edge runs off the map: cut the frame along every shoreline, and keep the pieces nobody has built on or laid a street across."""
    L = [LineString(w["pts"]) for w in Q["ways"] if w["tags"].get("natural") == "coastline" and len(w["pts"]) > 1]
    for r in Q["rels"]:
        if r["tags"].get("natural") in ("water", "bay") or r["tags"].get("waterway") == "riverbank": L += [LineString(p["pts"]) for p in r["parts"] if len(p["pts"]) > 1]
    L = [l for l in L if l.intersects(FRAME)]
    if not L: return []
    faces = list(polygonize(unary_union([l.intersection(FRAME.buffer(1)) for l in L] + [FRAME.exterior]))); T = STRtree(dry)
    return [f for f in faces if len(T.query(f, predicate="contains")) < max(1, f.area / 40000)]


def block_groups(slug):
    """Census block groups near a place, in its meters, with each one's cars, renters and children."""
    import shapefile
    z = zipfile.ZipFile("raw/tiger/cb_2023_51_bg_500k.zip"); b = next(n for n in z.namelist() if n.endswith(".shp"))[:-4]; R = shapefile.Reader(shp=io.BytesIO(z.read(b + ".shp")), dbf=io.BytesIO(z.read(b + ".dbf")), shx=io.BytesIO(z.read(b + ".shx")))
    (lo0, la0), (lo1, la1) = lonlat(slug, -1500, -1500), lonlat(slug, 1500, 1500); G, ids = [], []
    for sr in R.iterShapeRecords(bbox=[lo0, la0, lo1, la1]): g = shape(sr.shape.__geo_interface__); G.append(shapely.transform(g, lambda a: np.c_[local(slug, a[:, 0], a[:, 1])])); ids.append(sr.record["GEOID"])
    A = {}
    for t in ("b01001", "b25044", "b25003"):
        for r in csv.DictReader(open(f"raw/acs/acsdt5y2023-{t}.dat"), delimiter="|"):
            g = r["GEO_ID"][9:]
            if r["GEO_ID"].startswith("1500000US") and g in ids: A.setdefault(g, {}).update({k: float(v) for k, v in r.items() if "_E" in k})
    e = lambda g, t, n: A[g][f"{t}_E{n:03d}"]; F = {}
    for g in ids:
        hh, p = e(g, "B25044", 1), e(g, "B01001", 1)
        F[g] = dict(cars=sum(k * (e(g, "B25044", 3 + k) + e(g, "B25044", 10 + k)) for k in range(6)) / hh if hh else None, rent=e(g, "B25003", 3) / e(g, "B25003", 1) if e(g, "B25003", 1) else None, kids=sum(e(g, "B01001", n) for n in (4, 5, 28, 29)) / p if p else None)
    return G, [F[g] for g in ids]


def buses(slug):
    """Today's routes through the frame, each street once, and the new map's."""
    used, sh = {}, collections.defaultdict(list)
    for f, d in W.FEEDS.items():
        if not os.path.exists(d + "/shapes.txt"): continue
        names = {r["route_id"]: r["route_short_name"] for r in csv.DictReader(open(d + "/routes.txt", encoding="utf-8-sig"))}
        for t in csv.DictReader(open(d + "/trips.txt", encoding="utf-8-sig")):
            if t.get("shape_id"): used.setdefault((f, t["shape_id"]), names.get(t["route_id"]))
        for r in csv.DictReader(open(d + "/shapes.txt", encoding="utf-8-sig")): sh[f, r["shape_id"]].append((int(r["shape_pt_sequence"]), float(r["shape_pt_lon"]), float(r["shape_pt_lat"])))
    by = collections.defaultdict(list)
    for k, v in sh.items():
        if k in used: by[used[k]] += strings(LineString([local(slug, a, b) for _, a, b in sorted(v)]).intersection(FRAME))
    out = []
    for name, ls in sorted(by.items()):
        kept = []
        for l in sorted(ls, key=lambda l: -l.length): kept += [p for p in strings(l if not kept else l.difference(unary_union(kept).buffer(18))) if p.length > 120]
        out += [[name, line(p.simplify(3), 1)] for p in kept]
    import pickle; new = []
    for l in pickle.load(open("raw/whole/lines_today.pkl", "rb")):
        p = np.array(l.get("path") if l.get("path") is not None else l["xy"]); x, y = local(slug, p[:, 0] / ST.KX, p[:, 1] / ST.KY)
        if (np.hypot(x, y) < 2600).any(): new += [q for q in strings(LineString(np.c_[x, y]).intersection(FRAME)) if q.length > 60]
    kept = []
    for l in sorted(new, key=lambda l: -l.length): kept += [p for p in strings(l if not kept else l.difference(unary_union(kept).buffer(14))) if p.length > 60]
    return out, [line(p.simplify(3), 1) for p in meet(kept)]


def meet(ls, far=75):
    """Where two lines share a street only one is drawn, which leaves the other a few meters short of it. Carry each loose end to the line it was cut from."""
    out = []
    for i, l in enumerate(ls):
        c = list(l.coords); others = unary_union([m for j, m in enumerate(ls) if j != i])
        for end in (0, -1):
            q = Point(c[end])
            if 1 < others.distance(q) < far: t = others.interpolate(others.project(q)) if others.geom_type == "LineString" else min((m.interpolate(m.project(q)) for m in strings(others)), key=q.distance); c.insert(0 if end == 0 else len(c), (t.x, t.y))
        out.append(LineString(c))
    return out


def heights(slug, B, tags):
    """Each building's height: Overture's where it has one, its floors where the map says, and its neighbors' typical height otherwise."""
    from scipy.spatial import cKDTree
    L = [(x, y, h or (f * 3.1 if f else None)) for x, y, h, f, _ in json.load(open(f"raw/places/heights_{slug}.json"))["list"]]; L = [v for v in L if v[2]]; pts = np.array([v[:2] for v in L]); T = cKDTree(pts); out = []; seen = 0
    for g, t in zip(B, tags):
        c = g.representative_point(); near = [k for k in T.query_ball_point((c.x, c.y), math.sqrt(g.area) + 4) if g.buffer(1).contains(Point(pts[k]))]; h = L[near[0]][2] if near else None
        if h is None and re.fullmatch(r"[0-9.]+", t.get("building:levels", "")): h = float(t["building:levels"]) * 3.1 + 1
        seen += h is not None; out.append(h)
    c = np.array([(g.centroid.x, g.centroid.y) for g in B]); a = np.array([g.area for g in B]); known = np.array([h is not None for h in out]); KT = cKDTree(c[known]); v, va = np.array([h for h in out if h is not None]), a[known]
    for i, h in enumerate(out):
        if h is not None: continue
        k = [q for q in KT.query_ball_point(c[i], 250) if .5 < va[q] / a[i] < 2]; out[i] = float(np.median(v[k])) if len(k) > 4 else 2.6 if a[i] < 45 else 5.5 if a[i] < 480 else 5
    return [min(h, 90) for h in out], seen


def trees(slug, built, wet, road, middle):
    """A tree at each high point of the canopy map: close together by the block the page comes down to, and the big ones only farther off."""
    from PIL import Image, ImageDraw
    h = np.load(f"raw/places/canopy_{slug}.npz")["h"].astype(float); n = h.shape[0]; half = n / 2; im = Image.new("1", (n, n)); dr = ImageDraw.Draw(im)
    for g in built:
        for p in polys(g): dr.polygon([(float(x) + half, half - float(y)) for x, y in p.exterior.coords], fill=1)
    h = np.where(np.asarray(im) | (h < 3), 0, h); out = []
    yy, xx = np.mgrid[0:n, 0:n]; near = np.hypot(xx + .5 - half - middle[0], half - yy - .5 - middle[1]) < 430; wetp = prep(wet); T = STRtree(road)
    for zone, size, cap in ((near, 7, 5.5), (~near, 13, 8.5)):
        sm = ndi.gaussian_filter(h, 1.2); top = (sm == ndi.maximum_filter(sm, size=size)) & (sm > 2.5) & zone; J, I = np.nonzero(top); lab = np.zeros(h.shape, int); lab[J, I] = np.arange(1, len(J) + 1)
        d, ix = ndi.distance_transform_edt(lab == 0, return_indices=True); own = np.where((h > 0) & (d < cap + 1), lab[tuple(ix)], 0); area = np.bincount(own.ravel(), minlength=len(J) + 1)[1:]; r = np.clip(np.sqrt(area / math.pi), 1.2, cap)
        for j, i, q in zip(J, I, r):
            x, y = i + .5 - half, half - j - .5; t = Point(x, y)
            if q < (1.3 if size == 7 else 2.2) or abs(x) > HALF or abs(y) > HALF or wetp.contains(t): continue
            over = [road[k] for k in T.query(t) if road[k].contains(t)]
            if over and (e := over[0].boundary.distance(t)) < 5: b = over[0].boundary.interpolate(over[0].boundary.project(t)); x, y = (v + (v - w) / max(e, .01) * .8 for v, w in ((b.x, x), (b.y, y)))     # the map sees crowns, not trunks: stand it on the nearest verge
            elif over: continue
            out += [round(x * 2) / 2, round(y * 2) / 2, round(float(q) * 10) / 10, round(float(h[j, i]))]
    return out


def street(Q, homes, kids, B):
    """The stretch of small street the page comes down to: near the middle, straight, with homes along both sides, and at least a dozen children within five minutes' walk."""
    by = collections.defaultdict(list)
    for w in Q["ways"]:
        if w["tags"].get("highway") in SMALL and w["tags"].get("name") and len(w["pts"]) > 1: by[w["tags"]["name"]].append(LineString(w["pts"]))
    F = STRtree(B); best = None
    for ls in by.values():
        for l in strings(shapely.line_merge(unary_union(ls))):
            for L in (230, 190, 150):
                if l.length < L: continue
                for a in np.arange(0, l.length - L + 1, 20):
                    p = shapely.ops.substring(l, a, a + L); m = p.interpolate(.5, normalized=True); d = math.hypot(m.x, m.y)
                    if d > 560: continue
                    ends = Point(p.coords[0]).distance(Point(p.coords[-1])) / L; e = LineString([p.coords[0], p.coords[-1]]); side = [0, 0]
                    for k in F.query(p.buffer(34)):
                        g = B[k]
                        if g.area > 55 and p.distance(g) < 30: c = g.centroid; u, v = e.coords; side[(v[0] - u[0]) * (c.y - u[1]) - (v[1] - u[1]) * (c.x - u[0]) > 0] += math.sqrt(g.area)
                    score = ends ** 4 * min(1, 2.2 * min(side) / L) * min(1, sum(side) / L) * L ** .5 * (1.25 - d / 900)
                    if best is not None and score <= best[0]: continue
                    if kids[np.hypot(homes[:, 0] - m.x, homes[:, 1] - m.y) < FIVE_MIN].sum() >= 12: best = (score, p)
    return best[1]


GAMES = ["tag", "chalk", "ball", "rope", "hop", "bikes", "ball", "chalk", "tag", "rope", "bikes", "hop"]; MOST = dict(ball=10, rope=9, chalk=9, tag=13, hop=7, bikes=5)


def play(block, n, rng):
    """n children in games down the street, each game its own size."""
    k = max(3, min(int((block.length - 40) // 13.5) + 1, round(n / 4.6))); g = [GAMES[i % len(GAMES)] for i in range(k)]; size = [min(3, n // k) or 1] * k; i = 0
    while sum(size) < n:
        j = i % k; i += 1
        if size[j] < MOST[g[j]] or i > 40 * k: size[j] += 1
    while sum(size) > n: size[size.index(max(size))] -= 1
    out = []
    for i, (name, s) in enumerate(zip(g, size)): t = block.length / 2 + (i - (k - 1) / 2) * min(13.8, (block.length - 40) / max(1, k - 1)); out.append([name, s, *along(block, t, float(rng.uniform(-.7, .7)))])
    return out


def along(l, t, off=0.):
    a, b = l.interpolate(max(0, t - 1)), l.interpolate(t + 1); u = math.atan2(b.y - a.y, b.x - a.x); q = l.interpolate(t); return round(q.x - math.sin(u) * off, 1), round(q.y + math.cos(u) * off, 1), round(u, 2)


def driveways(Q, near, B, road, slug):
    """Mapped driveways by the block. In the three neighborhoods of houses with yards, one beside each house the map has none for."""
    D = [LineString(w["pts"]).buffer(1.5, cap_style="flat") for w in Q["ways"] if w["tags"].get("service") == "driveway" and len(w["pts"]) > 1 and LineString(w["pts"]).intersects(near)]
    if slug not in ("charlestowne", "hodges-manor", "smithfield"): return D
    T = STRtree(B); R = unary_union(road); have = STRtree(D) if D else None
    for g in B:
        if not 70 < g.area < 420 or not near.contains(g.centroid) or have and have.query(g.buffer(6), predicate="intersects").size: continue
        r = np.array(g.minimum_rotated_rectangle.exterior.coords)[:4]; c = np.array([g.centroid.x, g.centroid.y]); q = R.boundary.interpolate(R.boundary.project(Point(c))); u = np.array([q.x, q.y]) - c; far = np.hypot(*u)
        if far > 32: continue
        e = (r[1] - r[0]) / np.hypot(*(r[1] - r[0])); f = np.array([-e[1], e[0]]); u = max((e, -e, f, -f), key=lambda v: v @ u); v = np.array([-u[1], u[0]]); wide = max(abs((p - c) @ v) for p in r); front = max((p - c) @ u for p in r)
        for side in (1, -1):
            a, b = c + v * side * (wide + 1.9) + u * (front - 6), c + v * side * (wide + 1.9) + u * 60; l = LineString([a, b]).difference(R); l = strings(l); l = l and min(l, key=lambda l: l.distance(Point(a)))
            if not l or l.length > 34: continue
            p = l.buffer(1.5, cap_style="flat")
            if not any(B[k].intersects(p) for k in T.query(p)): D.append(p); break
    return D


def parked(need, D, lots, small, near, road, rng, ways):
    """As many cars as the homes have: in driveways first, then parking lots, then along the small streets."""
    spots = []
    for p in D:
        r = np.array(p.minimum_rotated_rectangle.exterior.coords)[:4]; e = [np.hypot(*(r[(k + 1) % 4] - r[k])) for k in range(4)]; k = int(np.argmax(e[:2])); u = (r[k + 1] - r[k]) / e[k]; c = np.array([p.centroid.x, p.centroid.y]); n = max(1, min(3, int(e[k] // 5.6)))
        for m in range(n):
            q = c + u * (m - (n - 1) / 2) * 5.4
            if p.buffer(.8).contains(Point(q)): spots.append((m, q[0], q[1], math.atan2(u[1], u[0])))
    cars = [v[1:] for v in sorted(spots, key=lambda v: v[0])][:need]; nd = len(cars); rows = []
    for g in lots:
        g = g.intersection(near)
        for p in polys(g):
            if p.area < 120: continue
            r = np.array(p.minimum_rotated_rectangle.exterior.coords)[:4]; k = int(np.argmax([np.hypot(*(r[1] - r[0])), np.hypot(*(r[2] - r[1]))])); u = (r[k + 1] - r[k]); L = np.hypot(*u); u = u / L; v = np.array([-u[1], u[0]]); c = r.mean(0); H = np.abs((r - c) @ v).max()
            in_ = prep(p.buffer(-1)); rows += [(q[0], q[1], math.atan2(v[1], v[0])) for b in np.arange(-H + 3, H - 2, 8.6) for a in np.arange(-L / 2 + 1.5, L / 2 - 1, 2.8) for q in [c + u * a + v * b] if in_.contains(Point(q))]
    rng.shuffle(rows); cars += [tuple(r) for r in rows[:max(0, need - nd)]]; nl = len(cars) - nd; tot = sum(l.length for l in small); tries = 0
    from scipy.spatial import cKDTree
    kerb = [(l, t, s) for l in small for t in np.arange(8, l.length - 8, 6.4) for s in (1, -1)]; kerb = [kerb[k] for k in rng.permutation(len(kerb))]; R = prep(unary_union(road)); have = []; T = STRtree(ways)

    def crossing(x, y, u):                                                     # nobody parks where another street comes in
        p = Point(x, y)
        for k in T.query(p.buffer(8.5)):
            l = ways[k]; d = l.project(p); a, b = l.interpolate(max(0, d - 2)), l.interpolate(min(l.length, d + 2)); turn = math.atan2(b.y - a.y, b.x - a.x) - u
            if l.distance(p) < 8.5 and abs(math.sin(turn)) > .5: return True
        return False
    for l, t, s in kerb:
        if len(cars) >= need: break
        x, y, u = along(l, t, s * 3.2)
        if near.contains(Point(x, y)) and R.contains(Point(x, y)) and not crossing(x, y, u) and all(abs(x - a) + abs(y - b) > 5.6 for a, b in have): have.append((x, y)); cars.append((x, y, u))
    return [cars[k] for k in rng.permutation(len(cars))], (nd, nl, len(cars) - nd - nl)


def place(slug, save):
    rng = np.random.default_rng(1228); Q = json.load(open(f"raw/places/osm_{slug}.json")); week = json.load(open(f"raw/places/week_{slug}.json")); H = np.array(week["homes"]); now_n, new_n = W.counts(slug, "today"), W.counts(slug, "new")
    B, tags = [], []
    for w in Q["ways"] + [dict(tags=r["tags"], pts=p["pts"]) for r in Q["rels"] for p in r["parts"] if p["role"] == "outer"]:
        if w["tags"].get("building", "no") != "no" and w["tags"]["building"] not in ("roof", "carport") and len(w["pts"]) > 3: g = fix(w["pts"]); g = max(polys(g), key=lambda p: p.area, default=None); g is not None and g.area > 12 and FRAME.contains(g.centroid) and (B.append(g), tags.append(w["tags"]))
    gone = areas(Q, lambda t: t.get("landuse") in ("construction", "brownfield")); from scipy.spatial import cKDTree; at = cKDTree(H[:, :2]); top, seen = heights(slug, B, tags)
    R = [w for w in Q["ways"] if w["tags"].get("highway") in WIDE and w["tags"].get("area") != "yes" and len(w["pts"]) > 1 and w["tags"].get("service") not in ("driveway", "parking_aisle", "drive-through") and w["tags"].get("tunnel") != "yes"]
    curb = unary_union([LineString(w["pts"]).buffer(WIDE[w["tags"]["highway"]] / 2 * (.8 if w["tags"].get("oneway") == "yes" and w["tags"]["highway"] in FAST else 1)) for w in R]).intersection(FRAME).simplify(.3); road = polys(curb)
    G, F = block_groups(slug); which = STRtree(G); bg = [next((k for k in which.query(Point(x, y)) if G[k].contains(Point(x, y))), None) for x, y in H[:, :2]]; get = lambda k, d: np.array([F[b][k] if b is not None and F[b][k] is not None else d for b in bg]); units = H[:, 3]
    cars_each = get("cars", 1.8); rent = get("rent", np.nan); share = get("kids", 0.)
    block = street(Q, H, H[:, 2] * share, B); mid = block.interpolate(.5, normalized=True); close = np.hypot(H[:, 0] - mid.x, H[:, 1] - mid.y); kids = float((H[:, 2] * share)[close < FIVE_MIN].sum()); n_kids = round(kids)
    # buildings: 0 isn't a home, 1 to 9 is a home that reaches 0 to 8 of the week's places, 10 is a home outside the circle
    out = []
    for g, t, h in zip(B, tags, top):
        p = g.representative_point(); d, k = at.query((p.x, p.y)); a = b = 0
        if d < .6: a, b = int(now_n[k]) + 1, int(new_n[k]) + 1
        elif t["building"] in W.HOMES and g.area > 45: a = b = 10
        fine = math.hypot(p.x - mid.x, p.y - mid.y) < 430; out.append([a, b, round(h * 10), flat(g.simplify(.3 if fine else .9).exterior, 10 if fine else 2)])
    dry = [b.representative_point() for b in B] + [p.interpolate(.5, normalized=True) for w in R if not w["tags"].get("bridge") for p in strings(LineString(w["pts"]).intersection(FRAME))]
    water = unary_union(sea(Q, dry) + areas(Q, lambda t: t.get("natural") == "water" or t.get("waterway") == "riverbank")); marsh = unary_union(areas(Q, lambda t: t.get("natural") == "wetland")).difference(water); water = water.simplify(1.2)
    parks = unary_union(areas(Q, lambda t: t.get("leisure") == "park" or t.get("natural") == "beach")).simplify(1); sand = unary_union(areas(Q, lambda t: t.get("natural") == "beach")).simplify(1); woods = unary_union(areas(Q, lambda t: t.get("natural") == "wood" or t.get("landuse") == "forest")).difference(water).simplify(2)
    lots = [g for g in areas(Q, lambda t: t.get("amenity") == "parking" and t.get("parking") not in ("underground", "multi-storey", "street_side") and t.get("building", "no") == "no") if g.area > 60]
    near = mid.buffer(330); small = [p for w in R if w["tags"]["highway"] in SMALL or w["tags"].get("service") == "alley" for p in strings(LineString(w["pts"]).intersection(near))]; D = driveways(Q, near, B, road, slug); need = round(float((units * cars_each)[close < 330].sum())); cars, how = parked(need, D, lots, small, near, road, rng, [p for w in R for p in strings(LineString(w["pts"]).intersection(near.buffer(30)))])
    lanes = [[1 if w["tags"]["highway"] in SMALL else 2 if w["tags"]["highway"] in FAST else 0, line(p.simplify(.5))] for w in R for p in strings(LineString(w["pts"]).intersection(FRAME))]
    walks = unary_union([LineString(w["pts"]).buffer(.9, cap_style="flat") for w in Q["ways"] if w["tags"].get("highway") in ("footway", "path", "cycleway", "pedestrian") and len(w["pts"]) > 1 and LineString(w["pts"]).intersects(near)]).intersection(near).difference(curb).simplify(.3)
    today, new = buses(slug); tried = {}
    if slug == "smithfield":                                               # the map leaves it out, so this is the one line we tried on top of it, and what it does, over four sets of departure times
        L = json.load(open("raw/whole/lines_today_west1.json"))[0]["path"]; tried = dict(tried=1); new = [line(p.simplify(3), 1) for p in strings(LineString([local(slug, a, b) for a, b in L]).intersection(FRAME))]; new_n = W.counts(slug, "west")
        for b in out:
            if 0 < b[0] < 10: p = Polygon(np.reshape(b[3], (-1, 2))).representative_point(); b[1] = int(new_n[at.query((p.x, p.y))[1]]) + 1
    # people, each in a home on their own block
    T = STRtree([b.representative_point() for b in B]); R0 = WALK_M
    def seat(g, n):
        a0, b0, a1, b1 = g.bounds; got = []
        while len(got) < 2 * n:
            x, y = rng.uniform(a0, a1), rng.uniform(b0, b1)
            if g.contains(Point(x, y)): got += [round(x), round(y)]
        return got
    now, carry = [], 0.
    for x, y, pop, _ in H:
        carry += pop; n = round(carry); carry -= n
        if n: k = T.nearest(Point(x, y)); now += seat(B[k] if B[k].representative_point().distance(Point(x, y)) < 1 else Point(x, y).buffer(8), n)
    child = []; w = H[:, 2] * share * (close < FIVE_MIN)
    for k in rng.choice(len(H), n_kids, p=w / w.sum()): child += [round(float(H[k, 0])), round(float(H[k, 1]))]
    # where the in-place plan would put homes: squares of a hundred meters on the commercial ground and its parking, the best covered first
    ground = unary_union(areas(Q, lambda t: t.get("landuse") in ("retail", "commercial")) + [g for g in lots if g.area > 2500]).difference(unary_union([water, parks] + gone)); new_people = NEWCOMERS[slug]; fill, more = [], []
    if new_people:
        want = max(1, round(new_people / 280)); best = None
        for ox in range(0, 100, 20):
            for oy in range(0, 100, 20):
                c = sorted(((box(x - 44, y - 44, x + 44, y + 44).intersection(ground).area / 7744, x, y) for x in range(-1000 + ox, 1000, 100) for y in range(-1000 + oy, 1000, 100) if math.hypot(x, y) < R0 - 30), reverse=True)[:want]; v = sum(q[0] for q in c)
                if best is None or v > best[0]: best = (v, c)
        fill = [[x, y] for v, x, y in best[1] if v > .3]; q = [divmod(new_people * i // len(fill), 1)[0] for i in range(len(fill) + 1)]
        for (x, y), n in zip(fill, np.diff(q)): more += seat(box(x - 44, y - 44, x + 44, y + 44).difference(box(x - 27, y - 27, x + 27, y + 27)), int(n))
    b = block.coords; u = math.degrees(math.atan2(b[-1][1] - b[0][1], b[-1][0] - b[0][0])); th = (84 - u + 90) % 180 - 90
    store = min(W.dests()["grocery"], key=lambda p: math.hypot(*local(slug, p["lon"], p["lat"]))); sx, sy = local(slug, store["lon"], store["lat"])
    zero = ((PLACES[slug][1] - ZERO[0]) * KX, (PLACES[slug][0] - ZERO[1]) * K); games = play(block, n_kids, rng); kerb = [along(block, t, s * 5.4) for t, s in zip(np.linspace(18, block.length - 18, 14) + rng.uniform(-3, 3, 14), [1, -1, -1, 1, -1, 1, 1, -1, 1, -1, 1, 1, -1, -1])]
    tree = trees(slug, B, water, road, (mid.x, mid.y)); R_ = prep(Point(0, 0).buffer(R0))
    d = dict(what="Made by data/scripts/front_places.py; its heading says what each part is, where it's from and what we placed. Meters east and north of the neighborhood's middle.", at=[round(v, 1) for v in zero], name=NAME[slug], frame=[round(v) for v in FRAME.bounds], r=round(R0), view=[round(mid.x, 1), round(mid.y, 1), round(th)],
             buildings=out, curb=rings(curb, 2), walks=rings(walks), drives=[flat(p.simplify(.3).exterior) for g in D for p in polys(g)], lanes=lanes, lots=[r for g in lots for r in rings(g.simplify(1), 2)], water=rings(water, 1), marsh=rings(marsh.simplify(3), 1), sand=rings(sand, 1), woods=rings(woods, 1), parks=rings(parks, 1),
             trees=tree, bus=today, new=new, fill=fill, people=round(float(H[:, 2].sum())), newcomers=new_people, cars_per_1000=round(1000 * float((units * cars_each).sum() / H[:, 2].sum())), now=now, more=more, kids=child, block=line(block), play=games, kerbside=[v for q in kerb for v in q], cars=[v for q in cars for v in (round(float(q[0]), 1), round(float(q[1]), 1), round(float(q[2]), 2))], store=[round(sx), round(sy)], **tried)
    known = ~np.isnan(rent); said = dict(children=n_kids, cars_by_the_block=len(cars), cars_their_homes_have=need, cars_a_household=round(float((units * cars_each).sum() / units.sum()), 2), rent=round(float((units * rent)[known].sum() / units[known].sum()), 3), new_neighbors=new_people, circles=f"{in_reach(slug)} of 8")
    print(slug, "buildings", len(out), "with a height", seen, "| trees", len(tree) // 4, "| block", round(block.length), "m,", round(math.hypot(mid.x, mid.y)), "m from the middle | children", round(kids, 1), "| cars", need, len(cars), "in driveways, lots, streets", how, "| fill", len(fill), "| buses", sorted({l[0] for l in today}), len(new), "|", said, flush=True)
    if save: open(f"../front/places/{slug}.json", "wb").write(dump(d))
    main = unary_union([LineString(w["pts"]) for w in R if w["tags"]["highway"] in FAST | {"tertiary"} and not w["tags"]["highway"].endswith("_link")]).intersection(Point(0, 0).buffer(R0))
    dots = [v for (x, y, pop, _), n in zip(H, now_n) for v in (round(float(x)), round(float(y)), int(n))]
    return slug, said, dict(name=NAME[slug], at=d["at"], line=f"{said['circles']} in reach", water=rings(water.intersection(Point(0, 0).buffer(R0)).simplify(6), 1), roads=[line(l.simplify(6), 1) for l in strings(shapely.line_merge(main)) if l.length > 60], homes=dots)


def mall():
    """The empty mall, and our proposal for its ground, building by building (street-smarts, public/front/plan.json, fetched to raw/mall/). The ground around it is the City of Norfolk's layers and the
    2024 laser survey, as front_page.py drew them (output/poplar_hall_ground.json)."""
    P, M = json.load(open("output/poplar_hall_ground.json")), json.load(open("raw/mall/plan.json")); ox, oy = MALL_AT; move = lambda r: [round(v + (oy if i % 2 else ox), 1) for i, v in enumerate(r)]; X = box(ox - 760, oy - 700, ox + 760, oy + 700).intersection(box(*P["frame"]))
    r_ = M["site"][0]; site = Polygon(np.reshape(move(r_[0] if isinstance(r_[0], list) else r_), (-1, 2))).buffer(0); ps = prep(site); c = lambda r: (sum(r[::2]) / (len(r) // 2), sum(r[1::2]) / (len(r) // 2)); near = prep(X)
    clip = lambda k, q=2: [r for g in P[k] for r in rings(unary_union([shapely.make_valid(Polygon(np.reshape(g[0], (-1, 2))))]).difference(unary_union([shapely.make_valid(Polygon(np.reshape(h, (-1, 2)))) for h in g[1:]]) if g[1:] else Polygon()).intersection(X), q)]
    B = [[11 if ps.contains(Point(c(b[3]))) else 10 if b[0] else 0, 0, b[1], b[3]] for b in P["buildings"] if near.contains(Point(c(b[3])))]; T = [v for i in range(0, len(P["trees"]), 4) if near.contains(Point(P["trees"][i:i + 2])) and not ps.contains(Point(P["trees"][i:i + 2])) for v in P["trees"][i:i + 4]]
    unwrap = lambda g: g[0] if isinstance(g[0], list) else g; hue = sorted({b[6] for b in M["buildings"]}); wide = lambda q: [round(v, 1) for v in q]
    d = dict(what="Made by data/scripts/front_places.py (mall), which says where it's from. Meters from the region's own zero.", at=[0, 0], name="Military Circle", frame=[round(v) for v in X.bounds], middle=[round(ox), round(oy)], buildings=B, curb=clip("curb"), lanes=[[k, line(p, 1)] for k, l in P["lanes"] for p in strings(LineString(np.reshape(l, (-1, 2))).intersection(X))], lots=clip("lots"), water=clip("water", 1), parks=clip("parks", 1), trees=T,
             hues=hue, plan=[[b[1], hue.index(b[6]), wide(move(b[2]))] for b in M["buildings"]], squares=[move(unwrap(g)) for g in M["squares"]], greens=[move(unwrap(g)) for g in M["greens"]], ponds=[move(unwrap(g)) for g in M["water"]], courts=[move(g) for g in M["courts"].values()], paths=[[w, move(l)] for _, w, l in M["lanes"]], site=flat(site.exterior), planted=[v for i in range(0, len(M["trees"]), 5) for v in (round(M["trees"][i] + ox, 1), round(M["trees"][i + 1] + oy, 1), M["trees"][i + 2], round(M["trees"][i + 3]))])
    open("../front/places/mall.json", "wb").write(dump(d)); print("mall: buildings", len(B), "on the site today", sum(b[0] == 11 for b in B), "| in the proposal", len(d["plan"]), "| trees", len(T) // 4, len(d["planted"]) // 4)


def in_reach(s):
    """How many of the eight the middle home gets to in time today, each judged by its own middle home, as the page's list is."""
    d = json.load(open("output/places.json"))["places"][s]["today"]; return sum(d["minutes"][k] <= v for k, v in W.LIMITS.items()) + (d["jobs"] >= W.JOBS)


dump = lambda o: re.sub(r"\.0(?=[,\]])", "", json.dumps(o, separators=(",", ":"))).encode()

if __name__ == "__main__":
    from multiprocessing import Pool
    os.makedirs("../front/places", exist_ok=True); want = [s for s in sys.argv[1:] if s in PLACES] or ([] if sys.argv[1:] else list(PLACES))
    with Pool(3) as p: got = p.starmap(place, [(s, True) for s in want], chunksize=1)
    if len(got) == len(PLACES):
        got = {s: (a, b) for s, a, b in got}
        open("../front/places/six.json", "wb").write(dump({s: got[s][1] for s in PLACES})); json.dump({s: got[s][0] for s in PLACES}, open("output/front_places.json", "w"), indent=1)
    if not sys.argv[1:] or "mall" in sys.argv: mall()
    for f in sorted(os.listdir("../front/places")): print(f, round(os.path.getsize("../front/places/" + f) / 1000), "KB")
