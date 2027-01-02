"""The front page's drawing, as data: one street, one neighborhood, the whole region, and Ghent with and without cars.

  output/poplar_hall_ground.json   Poplar Hall and the mall across the road, in meters east and north of one house there
                      (the page drew this first; the six neighborhoods it draws now come from front_places.py)
  front/region.json   one dot for every 100 people from Virginia Beach to Williamsburg, today, with the redrawn buses (reach/redraw.py)
                      and with the in-place plan's homes too, each marked by how many of the week's eight places the people there can reach without a car
  front/ghent-today.png, front/ghent-car-free.png   Ghent's ground by use, three meters to two pixels, as plain numbers
                      (0 outside, then the uses in the order below); the page colors them

Measured: the City's building footprints, curb lines, sidewalks, driveways, parking lots, streets and posted limits, and water, and its assessor's word for which are homes;
parks and the grocery store from OpenStreetMap; each home's walk to a park, along those streets (poplar_hall_parks.py); roof heights and trees from the 2024 laser survey (fetch_lidar.py); bus lines
from Hampton Roads Transit's timetable. Modeled: the squares the "centres" level fills (upcycle_in_place.py), the two new parks
(poplar_hall_parks.py) and the new bus line (poplar_hall_bus.py), who passes the eight-place test (reach/), and Ghent's car-free ground (ghent_aerial.py).
Placed by us: each person as a dot inside a house or a square that holds that many; the children, as many as live within five
minutes' walk of the typical home, all out on one quiet block beside it, with some neighbors at the curb; the parked cars, in real
driveways and then along the curb, at the region's 1.78 a household.

    python3 scripts/front_page.py           # from data/; writes ../front/
    python3 scripts/front_page.py region    # only the region: that part runs on the wider ground (GROUND=whole, scripts/twin.py)
    python3 scripts/front_page.py --check   # says whether ../front/ is what this would write
"""
import csv, io, json, math, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from shapely.affinity import translate
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box, shape
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely.strtree import STRtree
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."); os.chdir(D); sys.path.insert(0, "scripts")
if "region" in sys.argv: os.environ["GROUND"] = "whole"
import twin, unsprawl_spectra as SP, upcycle_in_place as I

P = json.load(open("output/poplar_hall.json")); HOUSE = P["the_house"]
K = 111195.; KX = math.cos(math.radians(36.85)); LON, LAT = HOUSE["lon"], HOUSE["lat"]
xy = lambda lo, la: ((lo - LON) * K * KX, (la - LAT) * K)
FRAME = box(*xy(-76.2325, 36.8385), *xy(-76.1965, 36.8615)); CLOSE = (-85., -465.)  # around here the drawing comes down to street level
FT = 0.3048006096
LIVED = {"Single Family - Detached", "Single Family - Attached", "Duplex", "Triplex", "Fourplex", "Apartment"}  # the assessor's words
rng = np.random.default_rng(1228)


def local(g):
    """A shape in degrees, in meters from the house."""
    import shapely
    return shapely.transform(shapely.force_2d(g), lambda a: np.c_[(a[:, 0] - LON) * K * KX, (a[:, 1] - LAT) * K])


def layer(name, frame=FRAME, props=False):
    x0, y0, x1, y1 = frame.bounds; lo0, lo1 = x0 / K / KX + LON, x1 / K / KX + LON; la0, la1 = y0 / K + LAT, y1 / K + LAT
    B = box(lo0, la0, lo1, la1)
    for f in json.load(open(f"raw/{name}.geojson"))["features"]:
        if not f["geometry"]: continue
        g = shape(f["geometry"])
        if not g.envelope.intersects(B): continue
        yield (local(g), f["properties"]) if props else local(g)


flat = lambda ring, q=10: [round(v * q) / q if q > 1 else round(v) for p in list(ring.coords)[:-1] for v in p]
parts = lambda g: [p for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon" and p.area > 1]
rings = lambda g, q=10: [[flat(p.exterior, q)] + [flat(h, q) for h in p.interiors if Polygon(h).area > 2] for p in parts(g)]
line = lambda l, q=10: [round(v * q) / q for p in l.coords for v in p]


# ---------- heights and trees, from the laser survey
def survey():
    """The tiles over the neighborhood on one 5-foot grid, in the City's own feet: what stands above the ground."""
    from pyproj import Transformer
    T = Transformer.from_crs(4326, 2284, always_xy=True); x0, y0, x1, y1 = FRAME.bounds
    c = [T.transform(x / K / KX + LON, y / K + LAT) for x in (x0, x1) for y in (y0, y1)]
    X0, Y0 = (min(v[i] for v in c) // 5 * 5 for i in (0, 1)); nx, ny = (int((max(v[i] for v in c) - o) // 5) + 1 for i, o in ((0, X0), (1, Y0)))
    up, soft = np.full((ny, nx), np.nan, np.float32), np.zeros((ny, nx), np.float32)
    import glob
    for f in sorted(glob.glob("raw/lidar/*.npz")):
        z = np.load(f); tx, ty = float(z["x0"]), float(z["y0"])
        i0, j0 = round((tx - X0) / 5), round((ty - Y0) / 5)
        if i0 > nx or j0 > ny or i0 < -501 or j0 < -501: continue
        g = z["ground"]; g = g[tuple(ndi.distance_transform_edt(~np.isfinite(g), return_distances=False, return_indices=True))]
        h = np.nan_to_num(z["other"] - g, nan=0); s = z["multi_n"] / np.maximum(1, z["high_n"])
        a, b, c0, d = max(0, j0), min(ny, j0 + 500), max(0, i0), min(nx, i0 + 500)
        up[a:b, c0:d] = h[a - j0:b - j0, c0 - i0:d - i0]; soft[a:b, c0:d] = np.where(z["high_n"] > 0, s, 0)[a - j0:b - j0, c0 - i0:d - i0]
    back = Transformer.from_crs(2284, 4326, always_xy=True)
    def at(j, i):  # the middle of a cell, in meters from the house
        lo, la = back.transform(X0 + 5 * (np.asarray(i) + .5), Y0 + 5 * (np.asarray(j) + .5)); return (lo - LON) * K * KX, (la - LAT) * K
    def cell(x, y):
        a, b = T.transform(np.asarray(x) / K / KX + LON, np.asarray(y) / K + LAT); return ((np.asarray(b) - Y0) // 5).astype(int), ((np.asarray(a) - X0) // 5).astype(int)
    return up, soft, at, cell


def mask_of(shapes, up, cell):
    """Which cells of the survey's grid lie in any of the shapes."""
    from PIL import ImageDraw
    im = Image.new("1", (up.shape[1], up.shape[0])); dr = ImageDraw.Draw(im)
    for g in shapes:
        for p in parts(g):
            a = np.asarray(p.exterior.coords); j, i = cell(a[:, 0], a[:, 1]); dr.polygon([(int(u), int(v)) for u, v in zip(i, j)], fill=1, outline=1)
    return np.asarray(im)


def outlines():
    """The City's building outlines, each with whether its lot is one the assessor calls homes."""
    B = [p for g in layer("buildings") for p in parts(g) if p.area > 12]; use = {r["gpin"]: r["use"] for r in csv.DictReader(open("raw/norfolk_parcels_joined.csv"))}
    lived = [g for g, q in layer("parcels", props=True) if use.get(q["GPIN"]) in LIVED]; lot = STRtree(lived)
    return B, [p.area >= 45 and any(lived[k].contains(p.representative_point()) for k in lot.query(p.representative_point())) for p in B]


def neighborhood(B=None, lived=None):
    """Poplar Hall for the walk to a park: its edge, the parks around it, the water, its homes, and the streets past the frame."""
    import poplar_hall_map_parks as Q
    if B is None: B, lived = outlines()
    league = local(next(shape(f["geometry"]) for f in json.load(open("raw/civic_leagues.geojson"))["features"] if f["properties"]["LEAGUE"] == "Poplar Hall")); inside = prep(league)
    parks = [local(Polygon(p)).buffer(0) for p in Q.parks("raw/reach/dest/51710.json")]
    return league, [p for p in parks if p.intersects(FRAME)], unary_union(list(layer("hydro_area"))), [b for b, h in zip(B, lived) if h and inside.contains(b.centroid)], [l for g in layer("streets", FRAME.buffer(600)) for l in getattr(g, "geoms", [g])]


def place():
    import poplar_hall_parks as W
    B, lived = outlines(); league, parks, pond, ours, ways = neighborhood(B, lived); home = prep(league); NEW = json.load(open("output/poplar_hall_parks.json"))["two_new_parks"]; spots = [xy(s["lon"], s["lat"]) for s in NEW["spots"]]
    # each home's walk to a park along the streets, today and with the two new ones
    S = W.Streets(ways); doors = np.array([(p.representative_point().x, p.representative_point().y) for p in ours]); then = S.walk([int(S.on[S.tree.query(s)[1]]) for s in spots], doors, True)
    walks = {id(p): 1 if g <= W.WALK else 2 if t <= W.WALK else 3 for p, g, t in zip(ours, W.today(S, parks, doors), then)}
    up, soft, at, cell = survey(); built = mask_of(B, up, cell)
    # a roof is the top of the building's cells; its eave is what the cells at its edge stand at
    out = []; seen = 0
    for p, lived_in in zip(B, lived):
        x0, y0, x1, y1 = p.bounds; gx, gy = np.meshgrid(np.arange(x0 + .5, x1, 1.2), np.arange(y0 + .5, y1, 1.2)); import shapely
        inside = shapely.contains_xy(p.buffer(-.6), gx, gy); z = np.array([])
        if inside.any():
            j, i = cell(gx[inside], gy[inside]); ok = (j >= 0) & (i >= 0) & (j < up.shape[0]) & (i < up.shape[1]); z = up[j[ok], i[ok]] * FT; s = soft[j[ok], i[ok]]; z = z[np.isfinite(z) & (s < .35) & (z > 1.8)]
        if len(z) >= 4: top, eave = float(np.percentile(z, 92)), float(np.percentile(z, 15)); seen += 1
        else: top, eave = (4.9, 2.9) if p.area > 60 else (3, 2.4)
        top = min(top, 30); eave = max(2.2, min(eave, top - .3)); c = p.centroid
        kind = walks.get(id(p), 4 if lived_in else 0)  # 0 isn't a home (a store, a school, a shed); in Poplar Hall a home is 1 with a park in ten minutes today, 2 with the new ones, 3 still without; 4 is a home elsewhere
        fine = math.hypot(c.x - CLOSE[0], c.y - CLOSE[1]) < 480; r = p.simplify(.35 if fine else .9); out.append([kind, round(top * 10), round(eave * 10), flat(r.exterior, 10 if fine else 2)])
    n = [sum(b[0] == k for b in out) for k in range(5)]; print("buildings", len(out), "with a surveyed roof", seen, "| homes in Poplar Hall", sum(n[1:4]), ": near a park", n[1], "| not", n[2] + n[3], ", and the new parks reach", n[2], "of those | homes elsewhere", n[4]); assert n[2] == NEW["reach"], (n, NEW)
    # trees: a crown is a local top that isn't a roof, with leaves enough to let some of the laser through
    h = np.nan_to_num(up, nan=0) * FT; veg = np.where(~ndi.binary_dilation(built) & (h > 2.6) & (soft > .15), h, 0); veg = np.where(veg > 32, 0, veg); sm = ndi.gaussian_filter(veg, 1.1)
    top = (sm == ndi.maximum_filter(sm, size=5)) & (sm > 2.2); J, II = np.nonzero(top); order = np.argsort(-sm[J, II]); lab = np.zeros(h.shape, int); lab[J[order], II[order]] = np.arange(1, len(order) + 1)
    d, ix = ndi.distance_transform_edt(lab == 0, return_indices=True); own = np.where((veg > 0) & (d < 5.5), lab[tuple(ix)], 0); area = np.bincount(own.ravel(), minlength=len(order) + 1)[1:] * (5 * FT) ** 2
    tx, ty = at(J[order], II[order]); tz = np.maximum(veg[J[order], II[order]], sm[J[order], II[order]]); tr = np.clip(np.sqrt(area / math.pi), 1.1, 6.5)
    F = prep(FRAME); lake = list(layer("hydro_area")); wet = prep(unary_union(lake)) if lake else None
    trees = [v for x, y, r, z in zip(tx, ty, tr, tz) if F.contains(Point(x, y)) and not (wet and wet.contains(Point(x, y))) for v in (round(x * 2) / 2, round(y * 2) / 2, round(r * 10) / 10, round(z))]
    print("trees", len(trees) // 4)
    # streets: the curb lines are the City's; the centerlines carry the posted limits
    curb = unary_union([g.buffer(0).intersection(FRAME) for g in layer("pavement")]).simplify(.35)
    # the survey sees crowns, not trunks: where a crown's middle hangs over the road, stand the tree on the nearest verge
    road = list(parts(curb)); tree = STRtree(road); moved = 0
    for i in range(0, len(trees), 4):
        t = Point(trees[i], trees[i + 1]); over = [road[k] for k in tree.query(t) if road[k].contains(t)]
        if over and (d := over[0].boundary.distance(t)) < 4:
            e = over[0].boundary.interpolate(over[0].boundary.project(t)); trees[i], trees[i + 1] = (round(v + (v - w) / max(d, .01) * .8, 1) for v, w in ((e.x, t.x), (e.y, t.y))); moved += 1
    print("trees stood back from the road", moved)
    lanes = []
    for g, q in layer("streets", props=True):
        s = q["SPEEDLIMIT"] or 0
        for l in getattr(g, "geoms", [g]):
            kind = 1 if 0 < s <= 20 and league.buffer(20).contains(l.centroid) else 2 if s >= 35 else 0
            lanes.append([kind, line(l.simplify(.5))])
    # the one new line (poplar_hall_bus.py), as its two halves, each from the supermarket out; and the homes in squares that parks alone leave short of something
    L = json.load(open("output/poplar_hall_bus.json")); new_line = [line(LineString([xy(lo, la) for la, lo in way])) for way in L["route"]]; mids = np.array([xy(lo, la) for la, lo, _ in L["squares"]])
    far_off = [i for i, b in enumerate(out) if 0 < b[0] < 4 and L["squares"][int(np.argmin(np.hypot(*(mids - [np.mean(b[3][::2]), np.mean(b[3][1::2])]).T)))][2]]; print("homes the new line is for", len(far_off))
    # buses: today's routes through the frame, each shape once
    sys_routes = {r["route_id"]: r["route_short_name"] for r in csv.DictReader(open("raw/gtfs/feed/routes.txt"))}
    used = {}
    for t in csv.DictReader(open("raw/gtfs/feed/trips.txt")):
        if t.get("shape_id"): used.setdefault(t["shape_id"], sys_routes.get(t["route_id"]))
    sh = {}
    for r in csv.DictReader(open("raw/gtfs/feed/shapes.txt")): sh.setdefault(r["shape_id"], []).append((int(r["shape_pt_sequence"]), float(r["shape_pt_lon"]), float(r["shape_pt_lat"])))
    bus = {}
    for k, v in sh.items():
        if k not in used: continue
        l = LineString([xy(a, b) for _, a, b in sorted(v)]).intersection(FRAME)
        for p in getattr(l, "geoms", [l]):
            if p.geom_type == "LineString" and p.length > 200: bus.setdefault(used[k], []).append(p)
    lines = []
    for name, ls in sorted(bus.items()):
        kept = []
        for l in sorted(ls, key=lambda l: -l.length):
            new = l if not kept else l.difference(unary_union(kept).buffer(18))
            for p in getattr(new, "geoms", [new]):
                if p.geom_type == "LineString" and p.length > 120: kept.append(p)
        lines += [[name, line(p.simplify(3))] for p in kept]
    print("bus routes in the frame", sorted(bus))
    # the in-place plan's squares, and people as dots
    G = I.grid(); pop = np.nan_to_num(G["pop"]).astype(float); L = I.layouts(G)[0]; lon, lat = (np.asarray(a) for a in twin.to_lonlat(G["f"], G["X"], G["Y"])); sx, sy = xy(lon, lat)
    add = L["centres"] - pop; W0, W1 = SP.walkshed(pop), SP.walkshed(L["centres"]); x0, y0, x1, y1 = FRAME.buffer(-60).bounds
    here = (sx > x0) & (sx < x1) & (sy > y0) & (sy < y1); fill = [[round(a), round(b)] for a, b in zip(sx[here & (add > 1)], sy[here & (add > 1)])]
    ph = np.zeros(pop.shape, bool)
    for i, j in np.argwhere(here & (pop > 0)): ph[i, j] = home.contains(Point(sx[i, j], sy[i, j]))
    w = P["walk"]; ij = min(map(tuple, np.argwhere(ph)), key=lambda q: abs(W0[q] - w["typical_home_today"]) + abs(W1[q] - w["with_strip_malls_and_centers_filled"]) + np.hypot(sx[q], sy[q]) / 50)
    mid = (float(sx[ij]), float(sy[ij])); R = SP.WALK_M
    print("the typical home's square", [round(v) for v in mid], "holds in its walk", round(W0[ij]), "then", round(W1[ij]), "| page says", w["typical_home_today"], w["with_strip_malls_and_centers_filled"], "| circle", R, "m")
    green = unary_union(parks); houses = STRtree(B); big = [b.representative_point() for b in B]
    def seat(x, y, n, where=None):
        got = []; cellbox = box(x - 50, y - 50, x + 50, y + 50); hs = [i for i in houses.query(cellbox) if cellbox.contains(big[i]) and 55 < B[i].area < 2500] if where is None else []
        for k in range(n):
            if hs:
                b = B[hs[int(rng.integers(len(hs)))]]; q = None; a0, b0, a1, b1 = b.bounds
                for _ in range(20):
                    u = Point(rng.uniform(a0, a1), rng.uniform(b0, b1))
                    if b.contains(u): q = u; break
                q = q or b.representative_point(); got += [round(q.x), round(q.y)]
            else:
                for _ in range(200):  # no house in the square: somewhere dry in it
                    q = Point(x + rng.uniform(-43, 43), y + rng.uniform(-43, 43))
                    if not (pond.contains(q) or green.contains(q)): break
                else: q = B[min((i for i in houses.query(q.buffer(300)) if 55 < B[i].area < 2500), key=lambda i: B[i].distance(q))].representative_point()  # a square that's all creek: the nearest house
                got += [round(q.x), round(q.y)]
        return got
    now, more, carry0, carry1 = [], [], 0., 0.
    for i, j in np.argwhere(here & ((pop > 0) | (add > 1))):
        if math.hypot(sx[i, j] - mid[0], sy[i, j] - mid[1]) > R: continue
        carry0 += pop[i, j]; n = int(round(carry0)); carry0 -= n; now += seat(sx[i, j], sy[i, j], n)
        if add[i, j] > 1: carry1 += add[i, j]; n = int(round(carry1)); carry1 -= n; more += seat(sx[i, j], sy[i, j], n, 1)
    print("dots in the walk", len(now) // 2, "and new", len(more) // 2)
    assert not any(pond.contains(Point(p)) for p in zip((now + more)[::2], (now + more)[1::2])), "someone is in the creek"
    # one quiet block by the typical home: straight, posted at 20, houses on both sides
    quiet = [LineString(np.reshape(l[1], (-1, 2))) for l in lanes if l[0] == 1]
    block = max((l for l in quiet if l.length > 180 and l.centroid.distance(Point(mid)) < 309), key=lambda l: Point(l.coords[0]).distance(Point(l.coords[-1])) / l.length * len([1 for k in houses.query(l.buffer(26)) if B[k].area > 60]) / l.length)
    def along(t, off=0.):
        a, b = block.interpolate(max(0, t - 1)), block.interpolate(t + 1); u = math.atan2(b.y - a.y, b.x - a.x); q = block.interpolate(t); return round(q.x - math.sin(u) * off, 1), round(q.y + math.cos(u) * off, 1), round(u, 2)
    games = [("ball", 6), ("rope", 5), ("chalk", 4), ("bikes", 4), ("tag", 6), ("hop", 4), ("ball", 5), ("chalk", 4), ("tag", 5), ("rope", 4), ("bikes", 3)]; want = P["children_5_to_14_within_five_minutes"]
    assert sum(n for _, n in games) == want, want
    order = [7, 4, 2, 9, 0, 5, 1, 3, 6, 8, 10]; step = 14.5; play = [[games[g][0], games[g][1], *along(36 + step * k, float(rng.uniform(-.8, .8)))] for k, g in enumerate(order)]
    curb_line = [along(t, side * 6.6) for t, side in zip(np.linspace(22, 196, 14) + rng.uniform(-3, 3, 14), [1, -1, -1, 1, -1, 1, 1, -1, 1, -1, 1, 1, -1, -1])]
    print("the block", round(block.length), "m at", [round(v) for v in (block.centroid.x, block.centroid.y)])
    # parked cars, 1.78 a household, in driveways first
    near = block.buffer(330); drives = [p for g in layer("driveways") for p in parts(g.buffer(0)) if p.area > 8 and p.intersects(near)]; homes = sum(1 for b in B if 70 < b.area < 500 and near.contains(b.representative_point())); need = round(homes * json.load(open("output/car_cost_frame.json"))["cars_a_household"]); cars = []
    spots_ = []
    for p in drives:
        r = np.array(p.minimum_rotated_rectangle.exterior.coords)[:4]; e = [np.hypot(*(r[(k + 1) % 4] - r[k])) for k in range(4)]; k = int(np.argmax(e[:2])); u = (r[k + 1] - r[k]) / e[k]; c0 = np.array([p.centroid.x, p.centroid.y]); n = max(1, min(3, int(e[k] // 5.6)))
        for m in range(n):
            q = c0 + u * (m - (n - 1) / 2) * 5.4
            if p.buffer(.8).contains(Point(q)): spots_.append((m, q[0], q[1], math.atan2(u[1], u[0])))
    spots_.sort(key=lambda v: v[0]); cars = [v[1:] for v in spots_[:need]]; kerb = [l for l in quiet if l.intersects(near)]; tot = sum(l.length for l in kerb); tries = 0
    while len(cars) < need and tries < 20000:
        tries += 1; u = rng.uniform(0, tot)
        for l in kerb:
            if u < l.length: break
            u -= l.length
        a, b = l.interpolate(max(0, u - 1)), l.interpolate(min(l.length, u + 1)); t = math.atan2(b.y - a.y, b.x - a.x); side = 1 if rng.random() < .5 else -1; q = l.interpolate(u); x, y = q.x - math.sin(t) * 3.4 * side, q.y + math.cos(t) * 3.4 * side
        if near.contains(Point(x, y)) and 6 < u < l.length - 6 and all(abs(x - v[0]) + abs(y - v[1]) > 6.5 for v in cars): cars.append((x, y, t))
    cars = [cars[k] for k in rng.permutation(len(cars))]; print("homes near the block", homes, "cars", len(cars), "of them in driveways", min(need, len(spots_)))
    dest = json.load(open("raw/reach/dest/51710.json")); store = min(dest["grocery"], key=lambda d: math.hypot(*xy(d["lon"], d["lat"])))
    near_park = min(parks, key=lambda p: p.distance(Point(0, 0))); from shapely.ops import nearest_points; gate = nearest_points(near_park, Point(0, 0))[0]
    walkway = unary_union([g.buffer(0) for g in layer("sidewalk_areas")]).intersection(near)
    lots = [g.buffer(0).intersection(FRAME).simplify(1) for g in layer("parking")]; ponds = [g.buffer(0).intersection(FRAME).simplify(1.2) for g in lake]
    return dict(what="Made by data/scripts/front_page.py; its heading says what each part is and where it's from. Meters east and north of the story's house.",
                frame=[round(v) for v in FRAME.bounds], buildings=out, curb=rings(curb, 2), walks=rings(walkway.simplify(.4)), drives=[flat(p.simplify(.4).exterior) for p in drives], lanes=lanes,
                lots=[r for g in lots for r in rings(g, 2)], water=[r for g in ponds for r in rings(g, 1)], parks=[r for p in parks for r in rings(p.intersection(FRAME).simplify(1), 1)], league=rings(league.simplify(4), 1), trees=trees, bus=lines, new_line=new_line, far_off=far_off,
                fill=fill, walk=dict(at=[round(v) for v in mid], r=round(R)), now=now, more=more, block=line(block), play=play, kerbside=[v for q in curb_line for v in q], cars=[v for q in cars for v in (round(q[0], 1), round(q[1], 1), round(q[2], 2))], new_parks=[[round(v) for v in s] for s in spots], park_walk=round(600 * 1.34 / 1.3), park=[round(gate.x), round(gate.y)], store=[round(v) for v in xy(store["lon"], store["lat"])])


NAMED = ("Newport News", "Hampton", "Suffolk", "Portsmouth", "Norfolk", "Chesapeake", "Virginia Beach", "Williamsburg", "York County")      # Poquoson and James City would print over their neighbors


VIEW = [-17500, 20500, 82500, 85000]                                         # Williamsburg to the ocean. The country past its south edge holds about one person in a hundred


def region():
    """One dot for 100 people. Today's dots stay where they are; the plan only adds."""
    G = I.grid(); M = I.masks(G); pop = np.nan_to_num(G["pop"]).astype(float); L = I.layouts(G)[0]["centres"]; T = I.thresholds(); add = np.maximum(0, L - pop); ny, nx = pop.shape; A = I.AGG
    lon, lat = (np.asarray(a) for a in twin.to_lonlat(G["f"], G["X"], G["Y"])); sx, sy = xy(lon, lat)
    import collections; rng = np.random.default_rng(100)                      # its own, so the region's dots and the neighborhood's don't shuffle each other
    key = lambda o: tuple(int(v) for v in o["id"].split("_"))
    RULE = {"grocery": 20, "pharmacy": 20, "clinic": 45, "library": 30, "worship": 30, "travel": 60, "park": 10}
    read = lambda f: {key(b): b for b in json.load(open(f"output/reach_whole/{f}.json"))["bg"]}; RD = json.load(open("output/redraw.json")); W = SP.walkshed(L)
    was, bus, then = read("redraw_today"), read("redraw_new"), read("redraw_new_centres"); close = [k for k in I.RULE if k != "library"]
    # three counts, square by square: today; the redrawn lines, with a park and a library close by and every store where it stands; and the same with homes on the strip malls and stores where there are neighbors to keep them
    p0, pb, p1 = (np.zeros(pop.shape, int) for _ in range(3)); known = np.zeros(pop.shape, bool)      # how many of the week's eight places each square can reach in time
    for i in range(ny):
        for j in range(nx):
            c = (i // A, j // A); t, n, b = was.get(c), bus.get(c), then.get(c); known[i, j] = b is not None
            if t: p0[i, j] = sum(t[k] is not None and t[k] <= v for k, v in RULE.items()) + (t["j45"] >= I.JOBS)
            if n: pb[i, j] = 2 + sum(n[k] is not None and n[k] <= I.RULE[k] for k in close) + (n["j45"] >= I.JOBS)          # 2: the park and the library
            if b: p1[i, j] = 2 + sum(b[k] is not None and b[k] <= I.RULE[k] or k in I.KINDS and W[i, j] >= T[k] for k in close) + (b["j45"] >= I.JOBS)
    base = M["mil"]; live = ~base & known; share = lambda w, n: 100 * (w * (n == 8))[live].sum() / w[live].sum(); said = RD["redrawn"]; shares = [share(pop, p0), share(pop, pb), share(L, p1)]
    print("region: the whole week, today", round(shares[0], 1), "| redrawn buses", round(shares[1], 1), "| the study", said["getting_there_today"]["whole_week"], "| and homes", round(shares[2], 1), "| the study", said["staying_open_centres"]["whole_week"])
    assert abs(shares[1] - said["getting_there_today"]["whole_week"]) < .2 and abs(shares[2] - said["staying_open_centres"]["whole_week"]) < .2
    # dots in groups that change together: how many of the eight they can reach today, with the buses, and with the homes too. On a base, or unknown: -1. New people: only the last
    was3 = np.where(live, p0 * 100 + pb * 10 + p1, -1); groups = [([int(k) // 100, int(k) // 10 % 10, int(k) % 10], pop * (was3 == k)) for k in np.unique(was3[(pop > 0) & live])] + [([-1, -1, -1], pop * ~live)] + [([-2, -2, int(k)], add * (live & (p1 == k))) for k in np.unique(p1[(add > 0) & live])]
    snake = [(i, j if i % 2 == 0 else nx - 1 - j) for i in range(ny) for j in range(nx)]; order = np.array([i * nx + j for i, j in snake]); dots = []; carry = collections.defaultdict(float)
    for k, w in groups:                                                       # what a group can't make a whole dot of goes to the next one that's as well off at the end, so few get lost in the rounding
        w = w.ravel()[order]; at = np.flatnonzero(w > 0); c = carry[k[0] == -2, k[2]]; d = []
        for q in at:
            c += w[q]; i, j = snake[q]
            while c >= 50: c -= 100; d += [round((sx[i, j] + rng.uniform(-60, 60)) / 10), round((sy[i, j] + rng.uniform(-60, 60)) / 10)]
        carry[k[0] == -2, k[2]] = c
        if d: dots.append([k, d])
    tell = lambda n: [round(100 * float((w_ * (c_ == n))[live].sum() / w_[live].sum()), 1) for w_, c_ in ((pop, p0), (pop, pb), (L, p1))]; by = [tell(n) for n in range(9)]; mean = [round(float((w_ * c_)[live].sum() / w_[live].sum()), 2) for w_, c_ in ((pop, p0), (pop, pb), (L, p1))]
    print("dots", sum(len(d) for k, d in dots if k[0] > -2) // 2, "and new", sum(len(d) for k, d in dots if k[0] == -2) // 2, "in", len(dots), "groups; places in reach, mean", mean, "; in 100 by places", by)
    lines, lines2 = ([[round(v / 10) for q in l for v in xy(*q)] for l in RD[k]] for k in ("lines", "lines_with_homes"))
    # the shore: where a square is half land
    from contourpy import contour_generator
    land = np.pad(ndi.gaussian_filter(G["land"].astype(float), .6), 1); shore = []
    gx, gy = sx[0, :], sy[:, 0]
    X = np.r_[2 * gx[0] - gx[1], gx, 2 * gx[-1] - gx[-2]]; Y = np.r_[2 * gy[0] - gy[1], gy, 2 * gy[-1] - gy[-2]]
    for c in contour_generator(X, Y, land).lines(.5):
        if len(c) < 8: continue
        g = Polygon(c).buffer(0)
        if g.area < 2.5e5: continue
        shore += [flat(q.simplify(45).exterior, 1) for q in parts(g)]
    names = [[n, *(round(float((v * pop)[G["city"] == q].sum() / pop[G["city"] == q].sum())) for v in (sx, sy))] for q, n in enumerate(I.U.CITY_ORDER) if n in NAMED]
    return dict(what="One dot for 100 people, in tens of meters from the story's house. dots: groups, each with how many of the week's eight places its people can reach without a car today, with the redrawn buses, and with the homes too (-1: on a base; -2: not here yet), then the dots. places: how many in 100 can reach 0, 1, ... 8, at each step; mean: the average person's count. lines and lines2: the redrawn buses, and as redrawn again once the homes are there, in tens of meters. shore: meters. view: the middle, width and height the page opens on, in meters.", dots=dots, places=by, mean=mean, lines=lines, lines2=lines2, shore=shore, cities=names, frame=[round(float(v)) for v in (sx.min(), sy.min(), sx.max(), sy.max())], view=VIEW)


def ghent():
    """Ghent's ground by use, shrunk to what the page shows, and where its corner sits."""
    import ghent_buses as GB
    _, g = GB.ghent_blocks(); la0, lo0 = g.centroid.y, g.centroid.x; kx, ky = 111320 * math.cos(math.radians(la0)), 110540; import shapely, ghent_aerial as GA
    b = shapely.transform(g, lambda a: np.c_[(a[:, 0] - lo0) * kx, (a[:, 1] - la0) * ky]).buffer(GA.PAD).bounds; m = json.load(open("../../ghent-streets/car-free/map.json"))
    assert abs((b[2] - b[0]) / .5 - m["w"]) < 2 and abs((b[3] - b[1]) / .5 - m["h"]) < 2
    x, y = xy(lo0, la0); pics = {}
    for name, f in (("today", "ground_today"), ("car-free", "ground_car_free")):
        im = Image.open(f"../../ghent-streets/car-free/{f}.png"); a = np.asarray(im); pal = np.array(im.getpalette()[:3 * 40]).reshape(-1, 3); want = [tuple(int(m["colours"][k][i:i + 2], 16) for i in (1, 3, 5)) for k in m["keys"]]
        to = np.zeros(256, np.uint8)
        for i, c in enumerate(pal): to[i] = int(np.argmin([sum((int(u) - v) ** 2 for u, v in zip(c, w)) for w in want]))
        a = to[a]; n = 3; h, w = a.shape[0] // n, a.shape[1] // n; t = a[:h * n, :w * n].reshape(h, n, w, n).transpose(0, 2, 1, 3).reshape(h, w, n * n); votes = np.stack([(t == k).sum(2) for k in range(len(m["keys"]))], 2); q = votes.argmax(2).astype(np.uint8)
        buf = io.BytesIO(); Image.fromarray(q * 20, "L").save(buf, "PNG", optimize=True); pics[f"ghent-{name}.png"] = buf.getvalue()
        area = np.isin(a, [m["keys"].index(k) for k in ("green_public", "green_private")]).sum() / (a > 0).sum(); print("Ghent", name, "green", round(100 * area, 1), "%", q.shape)
    near = lambda v, k: [round(u * .5) for u in v][:k]
    return pics, dict(x=round(x + b[0]), y=round(y + b[3]), w=round(m["w"] * .5), h=round(m["h"] * .5), keys=m["keys"], people=[round(v * .5) for v in m["people"]], more=[round(v * .5) for v in m["newcomers"]], cars=[round(v * .5) for v in m["cars"]])


if __name__ == "__main__":
    dump = lambda o: json.dumps(o, separators=(",", ":")).replace(".0,", ",").replace(".0]", "]").encode(); files = {}; stale = []
    if "region" in sys.argv: files, g = ghent(); r = region(); r["ghent"] = g; files["region.json"] = dump(r)
    else: files["place.json"] = dump(place())
    os.makedirs("../front", exist_ok=True)
    for n, b in files.items():
        f = "output/poplar_hall_ground.json" if n == "place.json" else f"../front/{n}"; same = os.path.exists(f) and open(f, "rb").read() == b
        if not same: stale.append(n)
        if "--check" not in sys.argv: open(f, "wb").write(b)
        print(n, round(len(b) / 1000), "KB")
    if "--check" in sys.argv: print("front/ is behind: " + ", ".join(stale) if stale else "front/ is up to date")
    rest = 0 if "region" in sys.argv else __import__("subprocess").run([sys.executable, os.path.abspath(__file__), "region", *sys.argv[1:]]).returncode
    sys.exit(bool(rest or ("--check" in sys.argv and stale)))
