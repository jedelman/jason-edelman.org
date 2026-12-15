"""Ghent from above: the ground today and car-free, one dot a person and one dot a car.

Jason, 12-13: "We're trying to go car free - lets focus on the goal. Let's do a aerial color coded view of current vs
car free Ghent - pedestrian spaces, shops, housing, bus stops, vs cars, streets, and parking, with dot unit density
visualization"

Ghent is the pilot's two civic leagues (ghent_buses.py). Every half metre of their ground is given one use, painted in
this order so that later layers win: water; parcels (yards, or public ground for the City's and its agencies'
parcels); everything outside the parcels (the street right of way: verges and medians); pavement (the City's
curb-to-curb layer); the curb lane where our rule parks cars (ghent_curbs.py); sidewalks; driveways; parking lots;
buildings by their parcel's use on the assessor's roll.

Today (residents at home, so the residents' cars):
  people   one dot a resident (2020 census blocks). A block's residents go to its homes in proportion to their
           floor area on the roll (a home with none on the roll gets its footprint times the homes' floors to footprint;
           at most 12 floors' worth of its footprint), and each home's dots sit on a regular grid turned to its long
           side, spread over its whole footprint. Jason, 12-15: "For some reason the dot distribution is squicking me -
           we should regularize their placement". DOTS=random keeps the first version, a dot at random on any home
           cell in the block
  cars     one dot a car (ACS 2019-2023, ghent_curbs.json): first one in every driveway and a second where the
           driveway is over 40 m^2 (ours), then a car to every 30 m^2 of lot on a home's parcel, then the rest on the
           curb lane; the lots of churches, shops and offices are drawn empty, as they are at night
  buses    every stop inside or within 30 m, sized by its departures an hour at midday (10 am to 3 pm), weekday
           2026-12-09, HRT's fall 2026 feed

Car-free (our sketch, from the model's rules and Jason's calls; nothing here is a design):
  streets  a street a bus runs along keeps a bus way (two 12-ft lanes on a two-way street, one on a one-way or a
           divided road's carriageway); every other street keeps a 20-ft fire lane, walked, which trucks and
           ambulances can use (street-smarts' maximal plan, 11-28). The 7 ft of carriageway along each curb is
           planted; the rest of the carriageway is paved for walking
  driveways  yard
  lots     a lot the infill model counts (paved, on a parcel it doesn't leave out, at least 0.1 acre, above the 2100
           line: infill_norfolk.py) becomes a courtyard building: five floors on half the lot around a courtyard
           held in common, and the model's people a square metre of lot (infill_norfolk.PEOPLE_M2); smaller lots
           and lots the model leaves out are unpaved to yard
  shops    the ground floors street-smarts' Ghent proposal converts (Ghent Neighborhood League only)
  buses    the five routes that serve Ghent (2, 4, 11, 23, 44) every 10 minutes, as ghent_buses.py; other routes as today
  people   today's residents where they are, plus the new courtyard buildings' residents
  cars     none

The other geometry (GEOM=house_adu; Jason, 12-14, after pricing a house and its accessory home on trust ground:
"Then we should work this as an alternate geometry for ghent-streets assuming it pencils"): each counted lot is cut
into house lots the median size of Ghent's detached houses' parcels (the roll's classes 512-514), and each holds a
house of the model's 1,076 sq ft on two floors (a 50 m2 footprint) and an accessory home of 538 sq ft on one floor
(Norfolk's limit, half the house), with 2.5 and 1.25 people at the model's 40 m2 each. The rest of each lot is yard.
House lots are laid on a lattice turned to each lot's long side, the best of four offsets, and kept where 80% of one
falls on the lot (ours). With it, each of today's detached houses (classes 512-514) whose yard can hold the accessory
home's 50 m2 footprint, square or 5 m by 10 m along or across the lot, gets one (YARD_ADUS=0 leaves them out): the yard is the parcel less its buildings and 1.5 m
around them, less 1 m along the lot line. Those clearances are ours, not Norfolk's setbacks for accessory buildings.

Outputs: output/ghent_aerial.png (both, side by side), output/ghent_aerial.json (shares of ground, counts); with
GEOM=house_adu, output/ghent_aerial_house_adu.png and .json.
Run from data/: python3 scripts/ghent_aerial.py   (GEOM=house_adu python3 scripts/ghent_aerial.py for the other)
"""
import collections, csv, json, math, os, sys
import numpy as np
import shapely
from shapely.geometry import shape, Point, LineString, Polygon, box
from shapely.ops import unary_union, transform, substring, polylabel
from shapely.affinity import rotate
from rasterio import features
from rasterio.transform import from_origin
from scipy.ndimage import distance_transform_edt

DATA = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(DATA, "output"); RAW = os.path.join(DATA, "raw")
sys.path.insert(0, os.path.join(DATA, "scripts"))
import ghent_buses as GB  # noqa: E402
import infill_norfolk as IN  # noqa: E402
import twin  # noqa: E402
import unsprawl as U  # noqa: E402
SURVEY = "/home/user/street-smarts/data/ghent"

FT = 0.3048
SQFT = 0.09290304
RES = 0.5                       # metres a cell
PAD = 60.0                      # context drawn around the leagues, metres
SEED = 12
CURB = 7 * FT                   # the curb lane, and the planted strip along each curb when the cars go
FIRE = 20 * FT                  # the fire lane on a street with no bus
LANE = 12 * FT                  # a bus lane
SPACE, CLEAR = 6.1, 6.1
LOT_M2 = 30.0
RES_BOTH, RES_ONE, ART_BOTH, ART_ONE = 26 * FT, 20 * FT, 36 * FT, 29 * FT
FIVE = {"2", "4", "11", "23", "44"}
GEOM = os.environ.get("GEOM", "courtyard")
TAG = "" if GEOM == "courtyard" else f"_{GEOM}"
HOUSE_M2, ADU_M2 = 1076 * 0.09290304, 538 * 0.09290304          # the model's home; Norfolk's ADU limit, half the house
HOUSE_FOOT, ADU_FOOT = HOUSE_M2 / 2, ADU_M2                      # two floors; one floor
PAIR_PEOPLE = (HOUSE_M2 + ADU_M2) / 40.0                         # the model's 40 m2 a person: 2.5 and 1.25
DOTS = os.environ.get("DOTS", "regular")


def alloc(n, w):
    """n whole dots shared in proportion to the weights w, by largest remainder."""
    w = np.asarray(w, dtype=float)
    if n <= 0 or not len(w) or w.sum() <= 0:
        return np.zeros(len(w), dtype=int)
    q = n * w / w.sum(); k = np.floor(q).astype(int)
    for i in np.argsort(-(q - k))[: n - k.sum()]:
        k[i] += 1
    return k


def lattice(poly, k):
    """k points on a regular grid turned to the shape's long side and spread over all of it (ours): the widest pitch
    that fits k grid points inside, then k of them taken evenly in reading order."""
    if k <= 0 or poly is None or poly.is_empty:
        return np.zeros((0, 2))
    if poly.geom_type == "MultiPolygon":
        parts = list(shapely.get_parts(poly))
        out = [lattice(q, int(kk)) for q, kk in zip(parts, alloc(k, [q.area for q in parts]))]
        return np.vstack(out) if out else np.zeros((0, 2))
    if poly.geom_type != "Polygon":
        c = poly.representative_point(); return np.array([[c.x, c.y]] * k)
    if k == 1:
        c = polylabel(poly, tolerance=0.25); return np.array([[c.x, c.y]])
    rr = list(poly.minimum_rotated_rectangle.exterior.coords)
    e = max(((rr[i], rr[i + 1]) for i in range(4)), key=lambda q: math.dist(q[0], q[1]))
    ang = math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0])
    o = poly.centroid
    flat = rotate(poly, -ang, origin=o, use_radians=True)
    bx0, by0, bx1, by1 = flat.bounds
    def grid(p):
        nx, ny = max(1, int((bx1 - bx0) / p) + 1), max(1, int((by1 - by0) / p) + 1)
        xs = bx0 + ((bx1 - bx0) - (nx - 1) * p) / 2 + np.arange(nx) * p
        ys = by1 - ((by1 - by0) - (ny - 1) * p) / 2 - np.arange(ny) * p
        X, Y = np.meshgrid(xs, ys)
        X, Y = X.ravel(), Y.ravel()
        ok = shapely.contains_xy(flat, X, Y)
        return X[ok], Y[ok]
    p = math.sqrt(poly.area / k) * 1.4
    while True:
        X, Y = grid(p)
        if len(X) >= k or p < 0.15:
            break
        p *= 0.96
    if not len(X):
        c = polylabel(poly, tolerance=0.25); return np.array([[c.x, c.y]] * k)
    pick = np.round(np.linspace(0, len(X) - 1, k)).astype(int) if len(X) >= k else np.resize(np.arange(len(X)), k)
    X, Y = X[pick], Y[pick]
    ca, sa = math.cos(ang), math.sin(ang)
    dx, dy = X - o.x, Y - o.y
    return np.c_[o.x + dx * ca - dy * sa, o.y + dx * sa + dy * ca]
MIDDAY = (10 * 3600, 15 * 3600)

# what each cell is (paint order for today is below); colours are the Unsprawled page's tokens where it has one
K = ["outside", "homes", "new_homes", "shops", "civic", "walk", "green_public", "green_private", "bus", "street", "parking", "water"]
NAME = {"homes": "Homes", "new_homes": ("New homes on former parking lots, five floors" if os.environ.get("GEOM", "courtyard") == "courtyard"
                                          else "New houses and accessory homes"), "shops": "Shops, cafes and workplaces", "civic": "Churches, schools, clinics, the City's buildings",
        "walk": "Sidewalks, walking streets and plazas", "green_public": "Public green: parks, verges, planted streets, courtyards",
        "green_private": "Yards and gardens", "bus": "Bus way", "street": "Streets for cars", "parking": "Parking: lots, curb lanes, driveways",
        "water": "Water"}
COL = {"outside": "#ffffff", "homes": "#f2a600", "new_homes": "#c2410c", "shops": "#ee7fac", "civic": "#9d8be8", "walk": "#efe2c6",
       "green_public": "#3f9a5a", "green_private": "#a9cf8a", "bus": "#1f66c2", "street": "#4f545b", "parking": "#9aa1a9",
       "water": "#d5e1eb"}
INK, CAR, STOP = "#16191d", "#c8324a", "#1757ac"
LABELS = {"COLLEY AVENUE": "Colley Ave", "COLONIAL AVENUE": "Colonial Ave", "W OLNEY ROAD": "W Olney Rd", "W BRAMBLETON AVENUE": "W Brambleton Ave",
          "HAMPTON BOULEVARD": "Hampton Blvd", "REDGATE AVENUE": "Redgate Ave", "MOWBRAY ARCH": "Mowbray Arch",
          "W PRINCESS ANNE ROAD": "W Princess Anne Rd", "BOISSEVAIN AVENUE": "Boissevain Ave", "SPOTSWOOD AVENUE": "Spotswood Ave"}


def use_of(n):
    """A building's use, from its parcel's class on the roll."""
    if n is None:
        return "civic"
    if 401 <= n <= 409 or (500 <= n < 600 and n not in (500, 522)) or n == 692:
        return "homes"
    if 400 <= n < 500 and n not in (477,):
        return "shops"
    return "civic"


def public_parcel(n):
    return n is not None and (610 <= n <= 629 or n in (615, 643, 644, 656, 677))


def main():
    rng = np.random.default_rng(SEED)
    blocks, poly_ll = GB.ghent_blocks()
    lat0, lon0 = poly_ll.centroid.y, poly_ll.centroid.x
    kx, ky = 111320 * math.cos(math.radians(lat0)), 110540
    to_m = lambda g: transform(lambda x, y, z=None: ((np.asarray(x) - lon0) * kx, (np.asarray(y) - lat0) * ky), g)
    to_ll = lambda x, y: (np.asarray(x) / kx + lon0, np.asarray(y) / ky + lat0)
    area = to_m(poly_ll)
    view = area.buffer(PAD)
    x0, y0, x1, y1 = view.bounds
    W, H = int(math.ceil((x1 - x0) / RES)), int(math.ceil((y1 - y0) / RES))
    T = from_origin(x0, y1, RES, RES)
    burn = lambda geoms, val=1, out=None: features.rasterize(
        [(g, val) for g in geoms if g is not None and not g.is_empty], out_shape=(H, W), transform=T, fill=0,
        out=out, dtype="int32") if out is None else features.rasterize(
        [(g, val) for g in geoms if g is not None and not g.is_empty], out_shape=(H, W), transform=T, out=out)
    mask = lambda geoms: burn(geoms, 1) > 0
    cx = x0 + (np.arange(W) + 0.5) * RES; cy = y1 - (np.arange(H) + 0.5) * RES

    def load(name, clip=view):
        out = []
        for f in json.load(open(os.path.join(RAW, f"{name}.geojson")))["features"]:
            if not f["geometry"]:
                continue
            g = to_m(shape(f["geometry"])).buffer(0) if f["geometry"]["type"].endswith("Polygon") else to_m(shape(f["geometry"]))
            if g.intersects(clip):
                out.append((g, f["properties"]))
        return out

    # ---- the roll
    roll, zone, land_value = {}, {}, collections.Counter()
    for r in csv.DictReader(open(os.path.join(RAW, "assessments.csv"), newline="")):
        roll.setdefault(r["gpin"], r["property_class_description"])
        try:
            land_value[r["gpin"]] += float(r["current_land_value"] or 0)      # every account on the parcel
        except ValueError:
            pass
    for r in csv.DictReader(open(os.path.join(RAW, "norfolk_parcels_joined.csv"), newline="")):
        zone[r["gpin"]] = r["zone"]
    num = lambda g: int(roll[g].split(" ")[0]) if roll.get(g, "")[:3].isdigit() else None

    parcels = [(p["GPIN"], g) for g, p in load("parcels")]
    parea = collections.Counter()
    for gp, g in parcels:
        parea[gp] += g.area
    ptree = shapely.STRtree([g for _, g in parcels])
    house_lots = [g.area for gp, g in parcels if num(gp) in (512, 513, 514) and g.representative_point().within(area)]
    PAIR_LOT = float(np.median(house_lots)) if house_lots else 438.0
    pairs = 0
    buildings = [g for g, _ in load("buildings")]
    pave = unary_union([g for g, _ in load("pavement")]).intersection(view)
    walks = unary_union([g for g, _ in load("sidewalk_areas")])
    drives = [g for g, _ in load("driveways")]
    lots = [g for g, _ in load("parking")]
    water = unary_union([g for g, _ in load("hydro_area")]) if load("hydro_area") else None
    streets = load("streets")

    def parcel_of(geom):
        p = geom.representative_point()
        for i in ptree.query(p, predicate="within"):
            return parcels[i][0]
        best, a = None, 0.0
        for i in ptree.query(geom):
            ov = parcels[i][1].intersection(geom).area
            if ov > a:
                best, a = parcels[i][0], ov
        return best

    # ---- streets: width and the curb lane our rule parks (as ghent_curbs.py)
    segs = []
    for g, pr in streets:
        if pr.get("CLASS") in ("1", "6", "7"):
            continue
        for L in shapely.get_parts(g.intersection(view)):
            if L.geom_type == "LineString" and L.length > 1:
                segs.append((L, pr))

    def width(L):
        n = L.length
        ds = np.arange(12, n - 12, 10.0) if n > 25 else np.array([n / 2])
        ws = []
        for t in ds:
            p = L.interpolate(t); a = L.interpolate(min(t + 1, n)); b = L.interpolate(max(t - 1, 0))
            dx, dy = a.x - b.x, a.y - b.y; h = math.hypot(dx, dy) or 1
            nx, ny = -dy / h, dx / h
            cut = LineString([(p.x - nx * 25, p.y - ny * 25), (p.x + nx * 25, p.y + ny * 25)])
            pc = [q for q in shapely.get_parts(cut.intersection(pave)) if q.distance(p) < 0.5]
            if pc:
                ws.append(pc[0].length)
        return float(np.median(ws)) if ws else None

    dtree = shapely.STRtree(drives)
    curb_geoms = []
    seg_info = []
    for L, pr in segs:
        w = width(L); one = pr.get("ONEWAY"); res = pr.get("ROW") == "residential"
        seg_info.append((L, pr, w))
        if w is None or one == 2:
            continue
        sides = (2 if w >= RES_BOTH else 1 if w >= RES_ONE else 0) if res else (2 if w >= ART_BOTH else 1 if w >= ART_ONE else 0)
        if not sides or L.length <= 2 * CLEAR + SPACE:
            continue
        S = substring(L, CLEAR, L.length - CLEAR)
        if sides == 2:
            strip = S.buffer(w / 2 + 0.5, cap_style="flat").difference(S.buffer(max(w / 2 - CURB, 0.1), cap_style="flat"))
        else:
            strip = S.buffer(w / 2 + 0.5, cap_style="flat", single_sided=True).difference(S.buffer(max(w / 2 - CURB, 0.1), cap_style="flat"))
        dw = [drives[i].buffer(1.0) for i in dtree.query(strip, predicate="intersects")]
        if dw:
            strip = strip.difference(unary_union(dw))
        curb_geoms.append(strip.intersection(pave))
    curb = unary_union(curb_geoms)

    # ---- paint today
    G = np.zeros((H, W), dtype=np.int8)
    code = {k: i for i, k in enumerate(K)}
    inside = mask([area])
    G[:] = code["green_public"]                                          # the right of way, until something else says
    priv, pub = [], []
    for g, s in parcels:
        (pub if public_parcel(num(g)) else priv).append(s)
    G[mask(priv)] = code["green_private"]
    G[mask(pub)] = code["green_public"]
    if water is not None and not water.is_empty:
        G[mask([water])] = code["water"]
    carriage = mask([pave])
    G[carriage] = code["street"]
    curbm = mask([curb]) & carriage
    G[curbm] = code["parking"]
    G[mask([walks]) & ~carriage] = code["walk"]
    drivem = mask(drives)
    G[drivem] = code["parking"]
    lot_parcel = [parcel_of(g) for g in lots]
    lotm = mask(lots)
    G[lotm] = code["parking"]
    b_use = []
    for g in buildings:
        gp = parcel_of(g)
        b_use.append((g, gp, use_of(num(gp))))
    for u in ("civic", "shops", "homes"):
        gs = [g for g, _, uu in b_use if uu == u]
        if gs:
            G[mask(gs)] = code[u]
    today = G.copy()

    # ---- people today: one dot a resident, on homes in their census block
    bl = {f["properties"]["GEOID"]: to_m(shape(f["geometry"])) for f in json.load(open(os.path.join(RAW, "census_blocks_2020.geojson")))["features"]
          if f["geometry"]}
    pop = {b[0]: b[3] for b in blocks}
    people, people_g, groups = [], [], []
    homes_m = today == code["homes"]
    if DOTS != "random":
        fa0 = collections.defaultdict(float)
        for r in csv.DictReader(open(os.path.join(RAW, "assessments.csv"), newline="")):
            fa0[r["gpin"]] += (float(r["residential_finished_living"] or 0) + float(r["commercial_building_area"] or 0)) * SQFT
        on_parcel = collections.Counter()
        for g, gp, u in b_use:
            on_parcel[gp] += g.area
        hf = [(fa0[gp] * g.area / on_parcel[gp], g.area) for g, gp, u in b_use if u == "homes" and fa0.get(gp, 0) > 0 and on_parcel[gp]]
        f2f = sum(a for a, _ in hf) / max(sum(b for _, b in hf), 1.0)      # the homes' floors to footprint, on the roll
        btree_b = shapely.STRtree([g for g, _, _ in b_use])
        for gid, n in pop.items():
            if n <= 0 or gid not in bl:
                continue
            B = bl[gid]
            idx = [int(i) for i in btree_b.query(B) if B.contains(b_use[int(i)][0].representative_point())]
            pick = []
            for uses in (("homes",), ("civic", "shops")):
                pick = [i for i in idx if b_use[i][2] in uses]
                if pick:
                    break
            if pick:
                w = []
                for i in pick:
                    g, gp, u = b_use[i]
                    f_ = fa0.get(gp, 0.0) * g.area / on_parcel[gp] if on_parcel[gp] else 0.0
                    # a parcel whose floor area sits on another parcel's footprint (condominium units) can give a
                    # shed hundreds of square metres; no home gets more than 12 floors' worth of its footprint (ours)
                    w.append(min(f_, g.area * 12.0) if f_ > 0 else g.area * f2f)
                for i, k in zip(pick, alloc(n, w)):
                    if k:
                        P = lattice(b_use[i][0], int(k))
                        people.append(P); people_g += [len(groups)] * len(P)
                        groups.append([int(k), int(n), len(pick), b_use[i][2]])
            else:
                ground = B.intersection(view).difference(pave)
                if ground.is_empty:
                    continue
                P = lattice(ground, int(n))
                people.append(P); people_g += [len(groups)] * len(P)
                groups.append([int(n), int(n), 0, "ground"])
    for gid, n in (pop.items() if DOTS == "random" else ()):
        if n <= 0 or gid not in bl:
            continue
        bm = mask([bl[gid]])
        cand = np.argwhere(bm & homes_m)
        if not len(cand):
            cand = np.argwhere(bm & np.isin(today, [code["civic"], code["shops"]]))
        if not len(cand):
            cand = np.argwhere(bm & (today != code["street"]))
        if not len(cand):
            continue
        pick = cand[rng.integers(0, len(cand), n)]
        people.append(np.c_[cx[pick[:, 1]] + rng.uniform(-RES / 2, RES / 2, n), cy[pick[:, 0]] + rng.uniform(-RES / 2, RES / 2, n)])
    people = np.vstack(people)
    if not people_g:
        people_g = [0] * len(people); groups = [[0, 0, 0, "homes"]]

    # ---- cars today
    C = json.load(open(os.path.join(OUT, f"ghent_curbs{GB.AREA_TAG}.json")))
    pk = C["parking"]
    n_cars = int(round(pk.get("cars") or pk.get("cars_today") or 0))
    home_parcels = {gp for _, gp, u in b_use if u == "homes"}
    cars, car_k = [], []                                              # car_k: 0 a driveway, 1 a home's lot, 2 the curb lane
    for g in drives:
        if not g.intersects(area):
            continue
        k = 2 if g.area > 40 else 1
        if DOTS != "random":
            P = lattice(g, k); cars += [tuple(q) for q in P]; car_k += [0] * len(P)
            continue
        for _ in range(k):
            p = g.representative_point() if _ == 0 else g.centroid
            cars.append((p.x + rng.uniform(-1, 1), p.y + rng.uniform(-1, 1))); car_k.append(0)
    lot_home_spaces = 0
    for g, gp in zip(lots, lot_parcel):
        if gp in home_parcels and g.intersects(area):
            n = int(g.intersection(area).area // LOT_M2)
            lot_home_spaces += n
            if DOTS != "random":
                P = lattice(g.intersection(area), n); cars += [tuple(q) for q in P]; car_k += [1] * len(P)
                continue
            cand = np.argwhere(mask([g.intersection(area)]))
            if len(cand) and n:
                pick = cand[rng.integers(0, len(cand), n)]
                cars += list(zip(cx[pick[:, 1]], cy[pick[:, 0]])); car_k += [1] * n
    cars, car_k = cars[:n_cars], car_k[:n_cars]
    on_curb = max(0, n_cars - len(cars))
    if DOTS != "random":                                               # spread along the curb lanes by their area
        parts = [q for sgeom in curb_geoms for q in shapely.get_parts(sgeom.intersection(area)) if q.area > 1]
        for q, k in zip(parts, alloc(on_curb, [q.area for q in parts])):
            P = lattice(q, int(k)); cars += [tuple(v) for v in P]; car_k += [2] * len(P)
    else:
        cand = np.argwhere(curbm & inside)
        if on_curb and len(cand):
            pick = cand[rng.choice(len(cand), min(on_curb, len(cand)), replace=False)]
            cars += list(zip(cx[pick[:, 1]], cy[pick[:, 0]])); car_k += [2] * len(pick)
    cars = np.array(cars)

    # ---- buses: departures an hour at midday, today and with the five every 10 minutes
    stops, routes, day_trips = GB.timetable()
    near = area.buffer(30)
    ss = {}
    for sid, (la, lo, nm) in stops.items():
        x, y = (lo - lon0) * kx, (la - lat0) * ky
        if near.contains(Point(x, y)):
            ss[sid] = (x, y, nm)
    dep = collections.defaultdict(lambda: collections.Counter())
    for rid, d, seq in day_trips["weekday"]:
        for _, sid, a, b in seq:
            if sid in ss and MIDDAY[0] <= b < MIDDAY[1]:
                dep[sid][(routes[rid][0], d)] += 1
    hrs = (MIDDAY[1] - MIDDAY[0]) / 3600
    stop_rows, stop_names = [], []
    for sid, (x, y, nm) in ss.items():
        now = sum(dep[sid].values()) / hrs
        later = sum((6.0 if r.lstrip("0") in FIVE else c / hrs) for (r, d), c in dep[sid].items())
        if now > 0:
            stop_rows.append((x, y, now, later, sorted({r.lstrip("0") for r, _ in dep[sid]}))); stop_names.append(nm)

    # ---- car-free
    G2 = today.copy()
    # the bus way: streets a bus runs along
    shp = collections.defaultdict(list)
    for r in csv.DictReader(open(os.path.join(GB.FEED, "shapes.txt"), encoding="utf-8-sig")):
        shp[r["shape_id"]].append((int(r["shape_pt_sequence"]), float(r["shape_pt_lon"]), float(r["shape_pt_lat"])))
    used = set()
    tr = list(csv.DictReader(open(os.path.join(GB.FEED, "trips.txt"), encoding="utf-8-sig")))
    shape_routes = collections.defaultdict(set)
    for t in tr:
        used.add(t["shape_id"])
        if t["route_id"] in routes:
            shape_routes[t["shape_id"]].add(routes[t["route_id"]][0].lstrip("0"))
    lines, route_lines = [], collections.defaultdict(list)
    for sid in sorted(used):
        pts = sorted(shp.get(sid, []))
        if len(pts) > 1:
            Lb = to_m(LineString([(lo, la) for _, lo, la in pts]))
            if Lb.intersects(view):
                lines.append(Lb.intersection(view.buffer(50)))
                for rn in sorted(shape_routes.get(sid, ())):
                    route_lines[rn].append(lines[-1])
    bus_lines = unary_union(lines).buffer(6)
    busway, fire = [], []
    for L, pr, w in seg_info:
        on_bus = L.length > 0 and L.intersection(bus_lines).length / L.length > 0.6
        one = pr.get("ONEWAY")
        if on_bus:
            busway.append(L.buffer(LANE / 2 if one in (1, 2) else LANE, cap_style="flat"))
        else:
            fire.append(L.buffer(FIRE / 2, cap_style="flat"))
    bm_ = mask([unary_union(busway)]) & carriage if busway else np.zeros_like(carriage)
    fm_ = mask([unary_union(fire)]) & carriage & ~bm_ if fire else np.zeros_like(carriage)
    edge = distance_transform_edt(carriage) * RES <= CURB
    G2[carriage] = code["walk"]
    G2[carriage & edge] = code["green_public"]
    G2[fm_] = code["walk"]
    G2[bm_] = code["bus"]
    G2[drivem & ~carriage & (G2 == code["parking"])] = code["green_private"]
    # lots: courtyard buildings on the ones the infill model counts; the rest unpaved
    H_el = U.elevation(twin.FRAMES["hr"])
    f = twin.FRAMES["hr"]
    new_bldg, court, unpaved, new_people = [], [], [], 0.0
    new_meta = []                                                        # (kind, floors, the lot piece's m2) for each new building
    export_lots = []                                                     # the counted lots' pieces, for street-smarts (export_plan)
    counted_m2 = 0.0
    lot_on_parcel = collections.Counter()
    by_parcel = collections.defaultdict(list)
    for g, gp in zip(lots, lot_parcel):
        by_parcel[gp].append(g)
    for gp, gs in by_parcel.items():
        pav = unary_union(gs).intersection(area)
        if pav.is_empty:
            continue
        n = num(gp) if gp else None
        z = zone.get(gp, "")
        ok = gp is not None and n is not None and n not in IN.CLASS_OUT and z not in IN.ZONE_OUT and not (300 <= n < 400)
        if ok and pav.area >= IN.MIN_LOT:
            # the 2100 line, on the model's 100 m squares (infill_norfolk.py's test)
            c = pav.representative_point(); lo, la = to_ll(c.x, c.y)
            xk, yk = twin.to_km(f, np.array([lo]), np.array([la])); ccx, ccy = twin.cell_of(xk, yk)
            el = H_el[int(ccy[0]), int(ccx[0])]
            ok = bool(np.isfinite(el) and el >= U.DRY_M)
        if not (ok and pav.area >= IN.MIN_LOT):
            unpaved.append(pav)
            continue
        counted_m2 += pav.area
        lot_on_parcel[gp] += pav.area
        if GEOM == "house_adu":                                          # house lots of Ghent's median size, a house and an ADU on each
            for piece in shapely.get_parts(pav):
                side = math.sqrt(PAIR_LOT)
                placed = 0
                # a lattice of house lots turned to the lot's long side, the best of four offsets (ours)
                rr = list(piece.minimum_rotated_rectangle.exterior.coords)
                e = max(((rr[i], rr[i + 1]) for i in range(4)), key=lambda q: math.dist(q[0], q[1]))
                ang = math.degrees(math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0]))
                org = piece.centroid
                flat = rotate(piece, -ang, origin=org)
                bx0, by0, bx1, by1 = flat.bounds
                best = []
                for ox, oy in ((0, 0), (side / 2, 0), (0, side / 2), (side / 2, side / 2)):
                    cells = [box(gx, gy, gx + side, gy + side) for gx in np.arange(bx0 - ox, bx1, side) for gy in np.arange(by0 - oy, by1, side)]
                    cells = [c for c in cells if c.intersection(flat).area >= 0.8 * c.area]
                    if len(cells) > len(best):
                        best = cells
                hs, as_ = math.sqrt(HOUSE_FOOT), math.sqrt(ADU_FOOT)
                for cell in best:
                    gx, gy = cell.bounds[0], cell.bounds[1]
                    hx, hy = gx + side * 0.30, gy + side / 2; ax, ay = gx + side * 0.75, gy + side / 2
                    new_bldg.append(rotate(box(hx - hs / 2, hy - hs / 2, hx + hs / 2, hy + hs / 2), ang, origin=org))
                    new_bldg.append(rotate(box(ax - as_ / 2, ay - as_ / 2, ax + as_ / 2, ay + as_ / 2), ang, origin=org))
                    new_meta += [("house", 2, PAIR_LOT), ("adu", 1, PAIR_LOT)]
                    placed += 1
                if not placed and piece.area >= 0.8 * PAIR_LOT:                # one pair where no whole cell fits
                    c = piece.representative_point(); hs = math.sqrt(HOUSE_FOOT); as_ = math.sqrt(ADU_FOOT)
                    new_bldg.append(box(c.x - hs - 1, c.y - hs / 2, c.x - 1, c.y + hs / 2))
                    new_bldg.append(box(c.x + 1, c.y - as_ / 2, c.x + 1 + as_, c.y + as_ / 2))
                    new_meta += [("house", 2, piece.area), ("adu", 1, piece.area)]
                    placed = 1
                pairs += placed
                new_people += placed * PAIR_PEOPLE
            continue
        new_people += pav.area * IN.PEOPLE_M2
        for piece in shapely.get_parts(pav):
            if piece.area < 50:
                unpaved.append(piece); continue
            lo_d, hi_d = 0.0, math.sqrt(piece.area)
            for _ in range(30):                                          # a ring of half the lot, the courtyard inside
                d = (lo_d + hi_d) / 2
                inner = piece.buffer(-d)
                if inner.area > 0.5 * piece.area:
                    lo_d = d
                else:
                    hi_d = d
            inner = piece.buffer(-lo_d)
            ring = piece.difference(inner)
            new_bldg.append(ring); court.append(inner); new_meta.append(("court", IN.FLOORS, piece.area))
            export_lots.append(piece)
    G2[mask(unpaved) & (G2 == code["parking"])] = code["green_private"]
    G2[(G2 == code["parking"]) & lotm] = code["green_private"]
    G2[mask(court)] = code["green_public"]
    backyard = 0
    if GEOM == "house_adu" and os.environ.get("YARD_ADUS", "1") == "1":
        # and one accessory home in the yard of each detached house with room for one: the yard is the parcel less its
        # buildings and 1.5 m around them, less 1 m along the lot line (our clearances, not Norfolk's setbacks)
        btree = shapely.STRtree(buildings)
        as_ = math.sqrt(ADU_FOOT)
        for gp, g in parcels:
            if num(gp) not in (512, 513, 514) or not g.representative_point().within(area):
                continue
            near = [buildings[i] for i in btree.query(g, predicate="intersects")]
            yard = (g.difference(unary_union(near).buffer(1.5)) if near else g).buffer(-1.0)
            if yard.is_empty:
                continue
            part = max(shapely.get_parts(yard), key=lambda q: q.area)
            c = polylabel(part, tolerance=0.25)
            rr = list(g.minimum_rotated_rectangle.exterior.coords)
            e = max(((rr[i], rr[i + 1]) for i in range(4)), key=lambda q: math.dist(q[0], q[1]))
            ang = math.degrees(math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0]))
            shapes = [box(c.x - as_ / 2, c.y - as_ / 2, c.x + as_ / 2, c.y + as_ / 2)] + [  # square, or 5 m by 10 m along or across the lot
                rotate(box(c.x - ADU_FOOT / 10, c.y - 2.5, c.x + ADU_FOOT / 10, c.y + 2.5), ang + d, origin=c) for d in (0, 90)]
            fit = next((b for b in shapes if b.within(part)), None)
            if fit is not None:
                new_bldg.append(fit); backyard += 1; new_meta.append(("yard_adu", 1, g.area))
                new_people += ADU_M2 / 40.0
    newm = mask(new_bldg)
    G2[newm] = code["new_homes"]
    G2[(G2 == code["parking"])] = code["green_private"]                 # anything else that parked a car
    # shops: the proposal's converted ground floors
    P = json.load(open(os.path.join(SURVEY, "proposal.json")))
    conv = {g for g, v in P["parcels"].items() if v.get("status") == "converted"}
    conv_b = [g for g, gp, u in b_use if gp in conv and u == "homes"]
    G2[mask(conv_b) & (today == code["homes"])] = code["shops"]
    # newcomers in the new buildings
    n_new = int(round(new_people))
    cand = np.argwhere(newm & inside)
    newcomers = np.zeros((0, 2)); new_g, new_groups = [], []
    if DOTS != "random" and n_new:
        wts = [g.area * fl for g, (kd, fl, la) in zip(new_bldg, new_meta)]
        pts = []
        for g, (kd, fl, la), k in zip(new_bldg, new_meta, alloc(n_new, wts)):
            if k:
                Q = lattice(g, int(k)); pts.append(Q); new_g += [len(new_groups)] * len(Q)
                new_groups.append([kd, int(k), round(la, 1), fl])
        newcomers = np.vstack(pts) if pts else newcomers
    elif len(cand) and n_new:
        pick = cand[rng.integers(0, len(cand), n_new)]
        newcomers = np.c_[cx[pick[:, 1]] + rng.uniform(-RES / 2, RES / 2, n_new), cy[pick[:, 0]] + rng.uniform(-RES / 2, RES / 2, n_new)]

    # ---- shares and counts
    cell_m2 = RES * RES
    share = lambda A: {k: float(((A == code[k]) & inside).sum()) * cell_m2 for k in K if k != "outside"}
    s0, s1 = share(today), share(G2)
    tot = float(inside.sum()) * cell_m2
    # ---- floor area: the roll's finished area on every floor (residential finished living plus commercial building
    # area, all of a parcel's accounts), by the parcel's use; parcels with a building and no area on the roll get their
    # footprint times their use's floors-to-footprint ratio (ours)
    fa = collections.defaultdict(float)
    for r in csv.DictReader(open(os.path.join(RAW, "assessments.csv"), newline="")):
        fa[r["gpin"]] += (float(r["residential_finished_living"] or 0) + float(r["commercial_building_area"] or 0)) * SQFT
    in_area = {gp for gp, sh_ in parcels if sh_.representative_point().within(area)}
    foot = collections.Counter()
    for g, gp, u in b_use:
        if gp in in_area:
            foot[gp] += g.area
    floor, rec_fp, est = collections.Counter(), collections.Counter(), collections.Counter()
    for gp in in_area:
        u = use_of(num(gp)); floor[u] += fa.get(gp, 0.0)
        if fa.get(gp, 0.0) > 0:
            rec_fp[u] += foot[gp]
    ratio = {u: floor[u] / rec_fp[u] for u in rec_fp if rec_fp[u] > 0}
    for gp in in_area:
        if fa.get(gp, 0.0) == 0 and foot[gp] > 0:
            u = use_of(num(gp)); est[u] += foot[gp] * ratio.get(u, 1.0)
    for u, v in est.items():
        floor[u] += v
    moved = sum(min(float(v.get("unit_sqft") or 0) * SQFT, fa.get(g, 0.0) or 1e12) for g, v in P["parcels"].items()
                if v.get("status") == "converted" and g in in_area)
    floor_cf = collections.Counter(floor)
    floor_cf["homes"] -= moved; floor_cf["shops"] += moved
    floor_cf["new_homes"] = counted_m2 * IN.FLOORS * IN.COVER * IN.USABLE if GEOM == "courtyard" else pairs * (HOUSE_M2 + ADU_M2) + backyard * ADU_M2
    OPEN = ["walk", "green_public", "green_private", "bus", "street", "parking", "water"]
    allsp = lambda sg, fl: {k: (sg[k] if k in OPEN else float(fl.get(k, 0.0))) for k in K if k != "outside"}
    a0, a1 = allsp(s0, floor), allsp(s1, floor_cf)
    t0, t1 = sum(a0.values()), sum(a1.values())
    res = {
        "what": "Ghent from above, today and car-free: every half metre of the pilot's two civic leagues by use; one dot a resident and one a car.",
        "jason": "We're trying to go car free - lets focus on the goal. Let's do a aerial color coded view of current vs car free Ghent - pedestrian spaces, shops, housing, bus stops, vs cars, streets, and parking, with dot unit density visualization",
        "area_m2": tot,
        "ground_m2": {"today": s0, "car_free": s1},
        "ground_share": {"today": {k: v / tot for k, v in s0.items()}, "car_free": {k: v / tot for k, v in s1.items()}},
        "for_cars_share": {"today": (s0["street"] + s0["parking"]) / tot, "car_free": (s1["street"] + s1["parking"]) / tot},
        "floor_m2": {"today": dict(floor), "car_free": dict(floor_cf)},
        "floor_estimated_m2": dict(est), "floor_to_footprint": ratio, "ground_floors_turned_to_shops_m2": moved,
        "geometry": GEOM,
        "new_homes_floor": ("the lots' area x five floors x half the lot built x 85% usable (infill_norfolk.py), to compare with the roll's finished area"
                            if GEOM == "courtyard" else "each pair's finished floor, the house's 1,076 sq ft and the accessory home's 538"),
        "all_space_m2": {"today": a0, "car_free": a1},
        "all_space_share": {"today": {k: v / t0 for k, v in a0.items()}, "car_free": {k: v / t1 for k, v in a1.items()}},
        "for_cars_share_all_space": {"today": (a0["street"] + a0["parking"]) / t0, "car_free": (a1["street"] + a1["parking"]) / t1},
        "homes_floor_a_resident_m2": {"today": floor["homes"] / max(len(people), 1),
                                      "car_free": (floor_cf["homes"] + floor_cf["new_homes"]) / max(len(people) + n_new, 1),
                                      "in_the_new_homes": IN.M2_PERSON},
        "house_and_accessory_home_pairs": ({"pairs": pairs, "homes": 2 * pairs, "lot_m2": PAIR_LOT, "house_lots_measured": len(house_lots),
                                            "people_a_pair": PAIR_PEOPLE, "pairs_if_every_lot_m2_held_one": counted_m2 / PAIR_LOT,
                                            "accessory_homes_behind_todays_houses": backyard,
                                            "people_an_accessory_home": ADU_M2 / 40.0} if GEOM == "house_adu" else None),
        "people": {"today": int(len(people)), "newcomers": n_new, "car_free": int(len(people)) + n_new},
        "cars": {"today": int(len(cars)), "in_driveways_and_home_lots": int(len(cars) - on_curb), "on_the_curb": int(on_curb), "car_free": 0},
        "home_lot_spaces": lot_home_spaces,
        "lots": {"counted_by_the_infill_model_m2": counted_m2, "counted_acres": counted_m2 / IN.ACRE,
                 "people_a_m2": IN.PEOPLE_M2 if GEOM == "courtyard" else pairs * PAIR_PEOPLE / max(counted_m2, 1),
                 # the roll's land value for each parcel, by the lot's share of the parcel's ground (infill_norfolk.py's rule)
                 "assessed_land_under_them": sum(land_value[gp] * min(1.0, a / parea[gp]) for gp, a in lot_on_parcel.items() if parea.get(gp)),
                 "homes_on_them": counted_m2 * IN.PEOPLE_M2 / IN.HOME_PEOPLE if GEOM == "courtyard" else 2 * pairs, "parcels": len(lot_on_parcel)},
        "shops_converted_buildings": len(conv_b),
        "bus_stops": [{"x": round(x, 1), "y": round(y, 1), "today_an_hour": round(a, 2), "car_free_an_hour": round(b, 2), "routes": r} for x, y, a, b, r in stop_rows],
        "bus_departures_an_hour_all_stops": {"today": sum(a for _, _, a, _, _ in stop_rows), "car_free": sum(b for _, _, _, b, _ in stop_rows)},
        "rules": __doc__.split("Today (residents")[1].split("Outputs:")[0].strip(),
    }
    res["more_of_everything"] = more(res)
    if GEOM == "courtyard":
        export_plan(to_ll, view, seg_info, bus_lines, route_lines, ss, dep, hrs, export_lots, unpaved, drives, lots)
    json.dump(res, open(os.path.join(OUT, f"ghent_aerial{TAG}{GB.AREA_TAG}.json"), "w"), indent=1)
    draw(res, today, G2, inside, newm, people, newcomers, cars, stop_rows, seg_info, (x0, x1, y0, y1), code)
    if os.environ.get("ZOOM_OUT"):
        zoom_export(os.environ["ZOOM_OUT"], res, today, G2, inside, people, newcomers, cars, stop_rows, seg_info, (x0, x1, y0, y1),
                    {"people_g": people_g, "groups": groups, "new_g": new_g, "new_groups": new_groups, "car_k": car_k,
                     "stop_names": stop_names})
    print(json.dumps({k: res[k] for k in ("ground_share", "for_cars_share", "people", "cars", "lots", "shops_converted_buildings",
                                          "bus_departures_an_hour_all_stops")}, indent=1))


def zoom_export(dst, res, today, G2, inside, people, newcomers, cars, stop_rows, seg_info, ext, info=None):
    """The map to zoom into (Jason, 12-15: "That Car Free Ghent map as well - I want that as a zoomable artifact!"). Each
    panel's ground at the raster's own half metre, as a paletted PNG (index 0, outside Ghent, transparent), and the
    people, cars, bus stops and street names as numbers in the PNGs' pixels, for a page to draw on top."""
    from PIL import Image
    x0, x1, y0, y1 = ext
    os.makedirs(dst, exist_ok=True)
    pal = []
    for k in K:
        h = COL[k].lstrip("#"); pal += [int(h[i:i + 2], 16) for i in (0, 2, 4)]
    for name, A in (("today", today), ("car_free", G2)):
        im = Image.fromarray(np.where(inside, A, 0).astype(np.uint8), mode="P")
        im.putpalette(pal + [0] * (768 - len(pal)))
        im.save(os.path.join(dst, f"ground_{name}.png"), optimize=True, transparency=0)
    flat = lambda P: [v for x, y in P for v in (round((x - x0) / RES, 1), round((y1 - y) / RES, 1))]
    best = {}
    for L, pr, w in seg_info:
        nm = pr.get("FULLNAME") or ""
        if nm in LABELS and (nm not in best or L.length > best[nm].length):
            best[nm] = L
    labels = []
    for nm, L in best.items():
        m = L.interpolate(0.5, normalized=True); a_ = L.interpolate(0.45, normalized=True); b_ = L.interpolate(0.55, normalized=True)
        ang = math.degrees(math.atan2(-(b_.y - a_.y), b_.x - a_.x))
        ang = ang - 180 if ang > 90 else ang + 180 if ang < -90 else ang
        labels.append({"text": LABELS[nm], "x": round((m.x - x0) / RES, 1), "y": round((y1 - m.y) / RES, 1), "deg": round(ang, 1)})
    out = {"what": zoom_export.__doc__.split("\n")[0], "res_m": RES, "w": int(today.shape[1]), "h": int(today.shape[0]),
           "keys": K, "names": NAME, "colours": COL, "ink": INK, "car": CAR, "stop": STOP,
           "people": flat(people), "newcomers": flat(newcomers), "cars": flat(cars),
           "stops": [{"x": round((x - x0) / RES, 1), "y": round((y1 - y) / RES, 1), "today": round(a, 2), "car_free": round(b, 2), "routes": r,
                      "name": (info or {}).get("stop_names", [""] * len(stop_rows))[i]}
                     for i, (x, y, a, b, r) in enumerate(stop_rows)],
           # what each dot is: a resident's home (dots placed, the census block's residents, homes they're spread over,
           # use), a newcomer's building (kind, dots placed, the lot piece's m2, floors), a car's place (0 driveway,
           # 1 a home's lot, 2 the curb lane)
           "people_g": (info or {}).get("people_g", []), "groups": (info or {}).get("groups", []),
           "new_g": (info or {}).get("new_g", []), "new_groups": (info or {}).get("new_groups", []),
           "car_k": [int(v) for v in (info or {}).get("car_k", [])],
           "labels": labels,
           "totals": {"people": res["people"], "cars": res["cars"], "bus": res["bus_departures_an_hour_all_stops"],
                      "ground_share": res["ground_share"], "for_cars_share": res["for_cars_share"], "area_m2": res["area_m2"]}}
    json.dump(out, open(os.path.join(dst, "map.json"), "w"), separators=(",", ":"))
    print("zoom export:", dst, out["w"], "x", out["h"], "px;", len(out["people"]) // 2, "people,", len(out["newcomers"]) // 2,
          "newcomers,", len(out["cars"]) // 2, "cars,", len(out["stops"]), "stops")


def export_plan(to_ll, view, seg_info, bus_lines, route_lines, ss, dep, hrs, export_lots, unpaved, drives, lots):
    """The car-free plan in longitude and latitude, for street-smarts' Ghent (tools/ghent/carfree.py), so its third change
    to the baseline draws the same streets, lots and buses as this aerial. Every street the rule remakes (with the City's
    CLASS, ONEWAY and ROW, and whether a bus runs along it), each bus route's line, each stop's departures an hour at
    midday today and with the five every 10 minutes, the lots the infill model counts (each piece; its people at
    infill_norfolk.PEOPLE_M2), the rest of the City's parking and its driveways (both to yard). No parcel ids: street-smarts
    finds its own parcels under each lot."""
    ll = lambda g: transform(lambda x, y, z=None: to_ll(x, y), g)
    r7 = lambda v: round(float(v), 7)
    def coords(g):
        g = ll(g.simplify(0.1))                                          # 10 cm: the drawing's half-metre cells are coarser
        if g.geom_type == "LineString":
            return [[r7(x), r7(y)] for x, y in g.coords]
        return [[[r7(x), r7(y)] for x, y in g.exterior.coords]] + [[[r7(x), r7(y)] for x, y in r.coords] for r in g.interiors]
    parts = lambda g, kind: [q for q in shapely.get_parts(g) if q.geom_type == kind and not q.is_empty]
    out = {
        "what": "Car-free Ghent, the Upcycle model's sketch (ghent_aerial.py), in longitude and latitude (WGS84) for street-smarts.",
        "jason": ["We're trying to go car free - lets focus on the goal.",
                  "Next up we should update the street-smarts explorer with the Car Free model."],
        "rules": {
            "streets": "Every street but interstates, private roads and median crossovers (the City's CLASS 1, 6, 7). A street a bus "
                       "runs along (60% of its length within 6 m of a route's line) keeps a bus way: two 12-ft lanes on a two-way "
                       "street, one on a one-way street or a divided road's carriageway. Every other street keeps a 20-ft fire "
                       "lane, walked. The 7 ft of carriageway along each curb is planted; the rest is paved for walking.",
            "driveways": "yard",
            "parking": "The City's parking lots (all of them, the counted lots' pieces included): what isn't built on goes to yard.",
            "lots": "A lot the infill model counts (paved, on a parcel it doesn't leave out, at least 0.1 acre, above the 2100 "
                    "line: infill_norfolk.py) becomes a courtyard building: five floors on half the lot around a courtyard "
                    "held in common. Smaller lots and lots the model leaves out are unpaved to yard.",
            "buses": "Routes 2, 4, 11, 23 and 44 every 10 minutes (ghent_buses.py); other routes as today.",
        },
        "params": {"floors": IN.FLOORS, "cover": IN.COVER, "usable": IN.USABLE, "people_a_m2_of_lot": IN.PEOPLE_M2,
                   "people_a_home": IN.HOME_PEOPLE, "m2_a_person": IN.M2_PERSON, "bus_lane_m": LANE, "fire_lane_m": FIRE,
                   "curb_planting_m": CURB, "five_routes": sorted(FIVE, key=int), "car_free_an_hour": 6.0,
                   "midday": "10 am to 3 pm, weekday", "min_piece_m2": 50.0},
        "streets": [],
        "routes": {rn: [coords(q) for g in gs for q in parts(g, "LineString")] for rn, gs in sorted(route_lines.items())},
        "stops": [],
        "lots": [{"poly": coords(q), "m2": round(q.area, 1), "people": round(q.area * IN.PEOPLE_M2, 2)} for q in export_lots],
        "parking": [coords(q) for g in lots if g.intersects(view) for q in parts(g, "Polygon")],
        "driveways": [coords(q) for g in drives if g.intersects(view) for q in parts(g, "Polygon")],
        "sources": {"streets": "City of Norfolk street centerlines (raw/streets.geojson: CLASS, ONEWAY, ROW, FULLNAME)",
                    "buses": "HRT's GTFS feed, fall 2026 (ghent_buses.FEED): shapes, trips, stop times; weekday 2026-12-09",
                    "lots": "City of Norfolk parking lots (raw/parking.geojson) and driveways (raw/driveways.geojson); the assessor's "
                            "roll and the City's zoning for which lots count (infill_norfolk.py)"},
    }
    for L, pr, w in seg_info:
        if L.length <= 0:
            continue
        on_bus = L.intersection(bus_lines).length / L.length > 0.6
        one = pr.get("ONEWAY")
        out["streets"].append({"line": coords(L), "name": pr.get("FULLNAME"), "class": pr.get("CLASS"), "oneway": one,
                               "row": pr.get("ROW"), "bus": bool(on_bus), "bus_lanes": (1 if one in (1, 2) else 2) if on_bus else 0,
                               "width_m": round(w, 2) if w else None})
    for sid, (x, y, nm) in sorted(ss.items()):
        now = sum(dep[sid].values()) / hrs
        later = sum((6.0 if r.lstrip("0") in FIVE else c / hrs) for (r, d), c in dep[sid].items())
        if now > 0:
            lo, la = to_ll(x, y)
            out["stops"].append({"id": sid, "lon": r7(lo), "lat": r7(la), "today_an_hour": round(now, 2),
                                 "car_free_an_hour": round(later, 2), "routes": sorted({r.lstrip("0") for r, _ in dep[sid]}, key=lambda r: (len(r), r))})
    json.dump(out, open(os.path.join(OUT, f"ghent_carfree_plan{GB.AREA_TAG}.json"), "w"), separators=(",", ":"))
    print("ghent_carfree_plan.json:", len(out["streets"]), "streets,", sum(s["bus"] for s in out["streets"]), "on a bus;",
          len(out["routes"]), "routes;", len(out["stops"]), "stops;", len(out["lots"]), "lot pieces,",
          round(sum(l["people"] for l in out["lots"])), "people;", len(out["parking"]), "parking lots;",
          len(out["driveways"]), "driveways")


def more(res):
    """Jason, 12-13: "people think Ghent is crowded. We have to convince them we could have more of everything if we
    have less cars". Each thing in total and a resident, today and car-free; and the lots split between courtyard homes
    and parks (ours): with homes on a share f of the counted lots and the rest a park, the newcomers are f times the
    sketch's and the park adds the half of each lot the building would have covered."""
    g, f = res["ground_m2"], res["floor_m2"]
    p0, p1 = res["people"]["today"], res["people"]["car_free"]
    bus = res["bus_departures_an_hour_all_stops"]
    things = {
        "public green": (g["today"]["green_public"], g["car_free"]["green_public"]),
        "yards and gardens": (g["today"]["green_private"], g["car_free"]["green_private"]),
        "sidewalks, walking streets and plazas": (g["today"]["walk"], g["car_free"]["walk"]),
        "public open space (public green and walking)": (g["today"]["green_public"] + g["today"]["walk"], g["car_free"]["green_public"] + g["car_free"]["walk"]),
        "floor area of shops, cafes and workplaces": (f["today"]["shops"], f["car_free"]["shops"]),
        "floor area of homes": (f["today"]["homes"], f["car_free"]["homes"] + f["car_free"]["new_homes"]),
        "bus departures an hour at midday": (bus["today"], bus["car_free"]),
        "ground for cars": (g["today"]["street"] + g["today"]["parking"], 0.0),
    }
    out = {k: {"today": a, "car_free": b, "times": (b / a if a else None), "a_resident_today": a / p0, "a_resident_car_free": b / p1,
               "a_resident_change": ((b / p1) / (a / p0) - 1) if a else None} for k, (a, b) in things.items()}
    walk0, walk1 = g["today"]["walk"], g["car_free"]["walk"]
    crowd = {"residents_a_hectare_of_walking_space": {"today": p0 / walk0 * 1e4, "car_free": p1 / walk1 * 1e4},
             "ground_for_cars_a_car_today_m2": (g["today"]["street"] + g["today"]["parking"]) / max(res["cars"]["today"], 1),
             "walking_space_a_resident_today_m2": walk0 / p0}
    lot, nn = res["lots"]["counted_by_the_infill_model_m2"], res["people"]["newcomers"]
    split = {}
    for share in (1.0, 0.75, 0.5):
        pg = g["car_free"]["green_public"] + 0.5 * lot * (1 - share); pe = p0 + nn * share
        split[f"homes_on_{int(share * 100)}pct_of_the_lots"] = {
            "newcomers": nn * share, "residents": pe,
            "public_green_a_resident": pg / pe, "public_open_space_a_resident": (pg + walk1) / pe,
            "all_green_a_resident": (pg + g["car_free"]["green_private"]) / pe, "walking_a_resident": walk1 / pe}
    return {"things": out, "crowding": crowd, "lots_split_between_homes_and_parks": split,
            "today_a_resident": {"public_green": g["today"]["green_public"] / p0, "public_open_space": (g["today"]["green_public"] + walk0) / p0,
                                 "all_green": (g["today"]["green_public"] + g["today"]["green_private"]) / p0, "walking": walk0 / p0}}


def draw(res, today, G2, inside, newm, people, newcomers, cars, stop_rows, seg_info, ext, code):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from matplotlib.colors import ListedColormap
    x0, x1, y0, y1 = ext
    cmap = ListedColormap([COL[k] for k in K])
    w_m, h_m = x1 - x0, y1 - y0
    fig_w, low = 15.0, 6.4
    map_h = fig_w / 2 * h_m / w_m
    fig = plt.figure(figsize=(fig_w, map_h + low), dpi=200)
    fig.patch.set_facecolor("white")
    top = map_h / (map_h + low)
    best = {}
    for L, pr, w in seg_info:
        nm = pr.get("FULLNAME") or ""
        if nm in LABELS and (nm not in best or L.length > best[nm].length):
            best[nm] = L
    p, cr, bd = res["people"], res["cars"], res["bus_departures_an_hour_all_stops"]
    panels = [(today, "Today, at night", f"{p['today']:,} people · {cr['today']:,} cars", people, cars, 0),
              (G2, "Car-free", f"{p['car_free']:,} people · no cars", np.vstack([people, newcomers]) if len(newcomers) else people,
               np.zeros((0, 2)), 1)]
    for A, title, sub, ppl, car, i in panels:
        ax = fig.add_axes([i * 0.5 + 0.005, 1 - top + 0.004, 0.49, top - 0.008])
        ax.imshow(np.where(inside, A, 0), cmap=cmap, vmin=0, vmax=len(K) - 1, extent=(x0, x1, y0, y1),
                  interpolation="antialiased", resample=True)
        ax.scatter(ppl[:, 0], ppl[:, 1], s=0.5, c=INK, lw=0, alpha=0.9, rasterized=True)
        if len(car):
            ax.scatter(car[:, 0], car[:, 1], s=2.4, c=CAR, lw=0, rasterized=True)
        for nm, L in best.items():
            m = L.interpolate(0.5, normalized=True); a_ = L.interpolate(0.45, normalized=True); b_ = L.interpolate(0.55, normalized=True)
            ang = math.degrees(math.atan2(b_.y - a_.y, b_.x - a_.x))
            ang = ang - 180 if ang > 90 else ang + 180 if ang < -90 else ang
            ax.text(m.x, m.y, LABELS[nm], rotation=ang, rotation_mode="anchor", ha="center", va="center", fontsize=7.5,
                    color=INK, fontweight="bold", bbox=dict(facecolor="white", edgecolor="none", pad=1.2, alpha=0.8), zorder=6)
        for x, y, a, b, r in stop_rows:
            v = a if i == 0 else b
            ax.scatter([x], [y], s=10 + 9 * v, facecolor="white", edgecolor=STOP, lw=1.4, zorder=5)
        ax.contour(np.flipud(inside.astype(float)), levels=[0.5], extent=(x0, x1, y0, y1), colors=[INK], linewidths=0.8, origin="lower")
        ax.set_xlim(x0, x1); ax.set_ylim(y0, y1); ax.set_aspect("equal"); ax.axis("off")
        ax.text(x0 + 10, y1 - 10, title, fontsize=18, fontweight="bold", va="top", color=INK)
        ax.text(x0 + 10, y1 - 75, sub, fontsize=11, va="top", color=INK)
        if i == 0:
            ax.plot([x0 + 20, x0 + 220], [y0 + 22, y0 + 22], color=INK, lw=2.5)
            ax.text(x0 + 120, y0 + 30, "200 m", ha="center", va="bottom", fontsize=9, color=INK)
    lg = fig.add_axes([0.02, 0.008, 0.96, 1 - top - 0.016]); lg.axis("off"); lg.set_xlim(0, 1); lg.set_ylim(0, 1)
    order = ["homes", "new_homes", "shops", "civic", "walk", "green_public", "green_private", "bus", "street", "parking", "water"]
    X0, WB, BH = 0.1, 0.83, 0.052
    accounts = [("The ground", res["ground_share"], res["for_cars_share"], "of the ground", 0.955, res["ground_m2"]),
                ("The ground and every floor: open ground plus the floor area of every building (bar length to scale)",
                 res["all_space_share"], res["for_cars_share_all_space"], "of all the space", 0.70, res["all_space_m2"])]
    for head, sh, cs, word, ytop, m2 in accounts:
        tots = {st: sum(m2[st].values()) for st in ("today", "car_free")}
        tmax = max(tots.values())
        lg.text(X0, ytop, head, fontsize=10.5, fontweight="bold", va="center", color=INK)
        for j, (st, lab) in enumerate([("today", "Today"), ("car_free", "Car-free")]):
            y = ytop - 0.115 - j * 0.09
            lg.text(0.0, y + BH / 2, lab, fontsize=11.5, fontweight="bold", va="center", color=INK)
            x = X0
            wb = WB * tots[st] / tmax
            car_from = None
            for kk in order:
                v = sh[st][kk]
                if v <= 0:
                    continue
                if kk == "street":
                    car_from = x
                lg.add_patch(plt.Rectangle((x, y), wb * v, BH, facecolor=COL[kk], edgecolor="white", lw=1.5))
                if v > 0.03:
                    tc = "white" if kk in ("street", "green_public", "bus", "new_homes") else INK
                    lg.text(x + wb * v / 2, y + BH / 2, f"{100 * v:.0f}%", ha="center", va="center", fontsize=9, color=tc)
                x += wb * v
                if kk == "parking" and car_from is not None:
                    lg.plot([car_from, car_from, x, x], [y + BH + 0.008, y + BH + 0.02, y + BH + 0.02, y + BH + 0.008], color=INK, lw=1)
                    lg.text((car_from + x) / 2, y + BH + 0.026, f"for cars: {100 * cs[st]:.0f}% {word}",
                            ha="center", va="bottom", fontsize=9, color=INK, fontweight="bold")
            lg.text(x + 0.006, y + BH / 2, f"{tots[st] / 1e6:.2f} km\u00b2", va="center", fontsize=9.5, color=INK)
    groups = [("For people", ["homes", "new_homes", "shops", "civic", "walk", "green_public", "green_private", "bus", "water"], 0.1, 3),
              ("For cars", ["street", "parking"], 0.8, 1)]
    for gname, items, gx, ncol in groups:
        lg.text(gx, 0.355, gname, fontsize=10.5, fontweight="bold", color=INK, va="center")
        for j, kk in enumerate(items):
            r, c = j % 3, j // 3
            xx, yy = gx + [0.0, 0.255, 0.54][c], 0.29 - r * 0.055
            lg.add_patch(plt.Rectangle((xx, yy), 0.014, 0.034, facecolor=COL[kk], edgecolor="#c9cdd3" if kk in ("walk", "water") else "none", lw=0.6))
            lg.text(xx + 0.02, yy + 0.017, NAME[kk], fontsize=9, va="center", color=INK)
    notes = [("o", INK, 3, "none", f"One dot a resident: {p['today']:,} today. Car-free, {p['car_free']:,}: the same people, and {p['newcomers']:,} more in "
                                       + ("courtyard buildings on the lots." if GEOM == "courtyard" else "houses and accessory homes on the lots and behind today's houses.")),
             ("o", CAR, 3, "none", f"One dot a car: the residents' {cr['today']:,}, {cr['on_the_curb']:,} of them on the curb. The lots of churches, shops and offices are empty at night. Car-free, none."),
             ("o", "white", 9, STOP, f"A bus stop, sized by buses an hour at midday: {bd['today']:.0f} departures an hour across Ghent's stops today; {bd['car_free']:.0f} with routes 2, 4, 11, 23 and 44 every 10 minutes.")]
    for j, (m, c, ms, ec, t) in enumerate(notes):
        yy = 0.105 - j * 0.04
        lg.plot([0.007], [yy], marker=m, ms=ms, mfc=c, mec=ec if ec != "none" else c, mew=1.3, ls="none")
        lg.text(0.02, yy, t, fontsize=9, va="center", color=INK)
    fig.savefig(os.path.join(OUT, f"ghent_aerial{TAG}{GB.AREA_TAG}.png"), dpi=200, facecolor="white")
    from PIL import Image                                                  # 256 colours: a third of the file, same picture
    im = Image.open(os.path.join(OUT, f"ghent_aerial{TAG}{GB.AREA_TAG}.png")).convert("RGB")
    im.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(os.path.join(OUT, f"ghent_aerial{TAG}{GB.AREA_TAG}.png"), optimize=True)


if __name__ == "__main__":
    main()
