"""Norfolk alone: the ground small-lot infill could use, and how far it takes the car-free test.

Jason, 12-12: "Let's take a look at just Norfolk - for the car free plan what's our existing inventory and how close
can we get to 100 just with small lot infill?"

No fund, no trust, no ground given back and nobody made to move: only courtyard buildings (courtyard_lots.py's: four
floors on half the lot, the model's home) on ground that is paved for parking or vacant today, and the people of
Norfolk who choose to move into them.

The inventory (prep, and again inside score):
  Infill ground is (a) the city's mapped parking areas, on the parcel they stand on, and (b) the unpaved part of
  parcels the assessor's roll classes as vacant land. Left out, as the model's rules 3 and 4 leave them: federal land
  and the port; land zoned military, industrial, airport or open space; industrial and utility classes, parks and
  cemeteries; parcels not on the roll; and ground below the 2100 line (unsprawl.py's DRY_M). A lot is a parcel with a
  tenth of an acre or more of such ground. Lots are laid on the model's 100 m squares (a 10 m lattice of points inside
  each piece), and hold PEOPLE_M2 people a square metre: five floors on half the lot (four until 12-13; Jason, 12-12:
  "Fifth floor, absolutely."), 85% of floor usable, 40 m2 a person, as the downtown massing has it. FLOORS=4 reruns
  the earlier building; TAG=_x writes the main run's outputs under another name.
  prep also writes origins for the 400 m cells that have room for MIN_CELL people but no residents today, so reach.py
  can time their trips.

The test (score) is reach.py's, scored as reach/unsprawled.py scores it: groceries and a pharmacy within 20 minutes,
a clinic within 45, a library and a congregation within 30, an airport, station or intercity bus within 60, a park or
the country within ten minutes' walk, and 25,000 jobs within 45 minutes, door to door on foot and by bus. Steps:
  0. Norfolk today.
  1. Homes on the lots where the test already passes. Anyone who fails may move in while there is room.
  a. Nobody moves: the shops today's density would keep open, a library branch and pocket parks (rules below)
     come to the people who already live where work and travel pass.
  2. The shops the new density keeps open. Ground is in play wherever the two things a lot cannot bring, work and
     travel, already pass (and a library and a congregation are in reach). Everyone living elsewhere, and everyone
     there with no park in reach, may move onto its lots that have a park in reach, the busiest ground first (the
     model's rule 5). A grocery, a pharmacy or a doctor's office opens on a lot's ground
     floor, one at a time where it brings the most people within reach, if the people within a 15-minute walk of it,
     shared with the others of its kind there, come to that kind's threshold (density_viability.py's). A cell still
     short of something is dropped and its newcomers placed again, until nothing changes.
  3. Public things, so every lot in play counts. A library branch where as many people lack one as Norfolk has to a
     branch today, and a pocket park (PARK_M2 of a lot) wherever it brings more people within ten minutes of a park
     than its ground would house. Everyone living outside the ground in play may move in.
People living on military land do not move (the model's rule 1).
Each is run with today's buses and with every route every 15 minutes (reach.py's FREQ=900).

Each lot also carries the roll's assessed land value, by share of its parcel's ground, so the ground a step builds on
can be priced (infill_norfolk_money.py).

From data/:
    python3 scripts/infill_norfolk.py prep
    python3 -I reach/reach.py output/reach_u/norfolk_infill.cfg.json output/reach_u/norfolk_infill.json 4
    FREQ=900 python3 -I reach/reach.py output/reach_u/norfolk_infill.cfg.json output/reach_u/norfolk_infill15.json 4
    python3 scripts/infill_norfolk.py score          # -> output/infill_norfolk.json
"""
import collections
import csv
import json
import os
import sys
import warnings

import numpy as np
import pyproj
import shapely
from scipy.ndimage import binary_opening, convolve, distance_transform_edt, gaussian_filter
from scipy.spatial import cKDTree
from shapely import STRtree
from shapely.geometry import shape
from shapely.ops import transform

warnings.simplefilter("ignore")
HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.normpath(os.path.join(HERE, ".."))
RAW = os.path.join(DATA, "raw")
OUT = os.path.join(DATA, "output")
RU = os.path.join(OUT, "reach_u")
sys.path.insert(0, HERE)
import twin                                                    # noqa: E402
import unsprawl as U                                           # noqa: E402

ACRE = 4046.8564224
AGG = 4                                                        # 100 m squares to a cell side, as reach/unsprawled.py
FLOORS, COVER, USABLE, M2_PERSON, HOME_PEOPLE = 5, 0.5, 0.85, 40.0, 2.5   # courtyard_lots.py's building with a fifth floor
FLOORS = int(os.environ.get("FLOORS", FLOORS))                 # Jason, 12-12: "Fifth floor, absolutely." (was 4)
TAG = os.environ.get("TAG", "")                                # suffix on the main run's output files, for comparison runs
PEOPLE_M2 = FLOORS * COVER * USABLE / M2_PERSON                # people a square metre of lot (531 a hectare at five floors)
if os.environ.get("HOMES_ACRE"):                               # cottage_courts.py: a lot holds this many homes an acre instead
    PEOPLE_M2 = float(os.environ["HOMES_ACRE"]) * HOME_PEOPLE / 4046.8564224
BUILDING_HOMES = 9                                             # Pederson's Prague buildings hold "8-10 units"
MIN_LOT = 0.1 * ACRE
STEP = 10.0                                                    # lattice, metres
MIN_CELL = 25.0                                                # room for ten homes: a cell worth timing trips from
ZONE_OUT = ("MI", "I-L", "I-G", "I-DW", "I-W", "A", "OSP")     # military, industrial, airport, open space
CLASS_OUT = {600: "federal land and the port", 601: "federal land and the port", 609: "federal land and the port",
             615: "parks, utilities and cemeteries", 644: "parks, utilities and cemeteries",
             677: "parks, utilities and cemeteries"}
WALK = 1.34 / 1.3                                              # metres a second as the crow flies (reach.py)
RULE = {"grocery": 20, "pharmacy": 20, "clinic": 45, "library": 30, "worship": 30, "travel": 60}
JOBS = 25000
PLAY_M = 10 * 60 * WALK
WALK15_M = 928.0                                               # density_viability.py's 15-minute walk
SHOPS = {"grocery": "Supermarket", "pharmacy": "Pharmacy", "clinic": "Physician's office"}
PARK_M2 = 0.25 * ACRE                                          # a pocket park: a quarter acre of a lot


def group(n):
    """Who holds a parcel, from the roll's class number."""
    if 401 <= n <= 407:
        return "apartment buildings"
    if n in (455, 456):
        return "parking lots and garages"
    if 400 <= n < 500:
        return "shops and offices"
    if 500 <= n < 600:
        return "houses and small buildings"
    if 670 <= n <= 676:
        return "religious"
    if 610 <= n <= 629:
        return "the city, its schools and housing authority"
    return "the state, universities, hospitals and nonprofits"


def inventory(H):
    """The lots, and their ground on the model's grid. Returns (grid of lot m2, tables)."""
    T = pyproj.Transformer.from_crs(4326, 32618, always_xy=True).transform
    Tinv = pyproj.Transformer.from_crs(32618, 4326, always_xy=True)
    roll = {}
    with open(os.path.join(RAW, "assessments.csv"), newline="") as fh:
        for r in csv.DictReader(fh):
            roll.setdefault(r["gpin"], r["property_class_description"])
    zone, league, landv, taxed = {}, {}, {}, {}
    with open(os.path.join(RAW, "norfolk_parcels_joined.csv"), newline="") as fh:
        for r in csv.DictReader(fh):
            zone[r["gpin"]], league[r["gpin"]] = r["zone"], r["league"]
            landv[r["gpin"]] = float(r["land_value"] or 0)                 # assessed land value, once per account
            taxed[r["gpin"]] = float(r["taxable_value"] or 0) > 0
    gp, geom = [], []
    for ft in json.load(open(os.path.join(RAW, "parcels.geojson")))["features"]:
        if ft["geometry"]:
            gp.append(ft["properties"]["GPIN"])
            geom.append(transform(T, shape(ft["geometry"])).buffer(0))
    park = [transform(T, shape(ft["geometry"])).buffer(0)
            for ft in json.load(open(os.path.join(RAW, "parking.geojson")))["features"] if ft["geometry"]]
    ptree = STRtree(park)
    f, elev = H["f"], np.nan_to_num(H["elev"], nan=-9)
    ny, nx = elev.shape

    def lattice(piece):
        x0, y0, x1, y1 = piece.bounds
        xs, ys = np.arange(x0 + STEP / 2, x1, STEP), np.arange(y0 + STEP / 2, y1, STEP)
        if len(xs) and len(ys):
            X, Y = np.meshgrid(xs, ys)
            m = shapely.contains_xy(piece, X.ravel(), Y.ravel())
            if m.any():
                return X.ravel()[m], Y.ravel()[m]
        p = piece.representative_point()
        return np.array([p.x]), np.array([p.y])

    grid = np.zeros((ny, nx))
    held = collections.defaultdict(lambda: np.zeros((ny, nx)))            # the same ground, by who holds it
    val = np.zeros((ny, nx)); val_taxed = np.zeros((ny, nx))              # assessed land value under that ground, $ a square
    held_val = collections.defaultdict(lambda: np.zeros((ny, nx)))
    lot_val = collections.Counter(); lot_val_taxed = 0.0
    where = collections.defaultdict(collections.Counter)                  # square -> civic league -> m2
    out = collections.Counter()                 # paved m2 left out, by reason
    paved_by, vacant_by = collections.Counter(), collections.Counter()      # eligible m2 before the lot and dry tests
    lots = []                                   # (group, kind, m2 on dry ground)
    small = collections.Counter(); wet = collections.Counter()
    all_paved = 0.0
    for g, s in zip(gp, geom):
        hits = [park[i] for i in ptree.query(s) if s.intersects(park[i])]
        pav = shapely.unary_union([s.intersection(p) for p in hits]) if hits else None
        pav_m2 = pav.area if pav is not None else 0.0
        all_paved += pav_m2
        desc = roll.get(g, "")
        n = int(desc.split(" ")[0]) if desc[:3].isdigit() else None
        vac = "vacant" in desc.lower()
        if pav_m2 == 0 and not vac:
            continue
        z = zone.get(g, "")
        if n is None:
            why = "parcels not on the roll"
        elif n in CLASS_OUT:
            why = CLASS_OUT[n]
        elif z in ZONE_OUT or 300 <= n < 400:
            why = "military, industrial, airport and open-space zoning, and industrial classes"
        else:
            why = None
        if why:
            out[why] += pav_m2
            continue
        grp = group(n)
        pieces = []
        if pav_m2 > 0:
            pieces.append(("paved", pav))
            paved_by[grp] += pav_m2
        if vac:
            rest = s.difference(pav) if pav is not None else s
            if rest.area > 0:
                pieces.append(("vacant", rest))
                vacant_by[grp] += rest.area
        total = sum(p.area for _, p in pieces)
        if total < MIN_LOT:
            for k, p in pieces:
                small[k] += p.area
            continue
        dry_m2 = collections.Counter()
        lname = league.get(g, "")
        lname = "(no civic league)" if not lname or lname.lower() == "no civic league" else lname
        for k, p in pieces:
            x, y = lattice(p)
            lon, lat = Tinv.transform(x, y)
            xk, yk = twin.to_km(f, np.asarray(lon), np.asarray(lat))
            cx, cy = twin.cell_of(xk, yk)
            ok = (cx >= 0) & (cx < nx) & (cy >= 0) & (cy < ny)
            w = p.area / len(x)
            dry = ok.copy()
            dry[ok] = elev[cy[ok], cx[ok]] >= U.DRY_M
            np.add.at(grid, (cy[dry], cx[dry]), w)
            np.add.at(held[grp], (cy[dry], cx[dry]), w)
            v = landv.get(g, 0.0) * w / s.area if s.area > 0 else 0.0     # the parcel's land value, by share of its ground
            np.add.at(val, (cy[dry], cx[dry]), v)
            np.add.at(held_val[grp], (cy[dry], cx[dry]), v)
            lot_val[grp] += v * dry.sum()
            if taxed.get(g):
                np.add.at(val_taxed, (cy[dry], cx[dry]), v)
                lot_val_taxed += v * dry.sum()
            for a, b in zip(cy[dry].tolist(), cx[dry].tolist()):
                where[(a, b)][lname] += w
            dry_m2[k] += w * dry.sum()
            wet[k] += w * (~dry).sum()
        if sum(dry_m2.values()) > 0:
            lots.append((grp, dry_m2["paved"], dry_m2["vacant"]))

    ac = lambda m2: m2 / ACRE
    L = np.array([[p, v] for _, p, v in lots])
    size = L.sum(1)
    bands = [("under a quarter acre", 0, 0.25), ("a quarter acre to one acre", 0.25, 1), ("one to five acres", 1, 5),
             ("five acres or more", 5, 1e9)]
    by_group = {}
    for grp in sorted(set(g for g, _, _ in lots), key=lambda k: -sum(p + v for g, p, v in lots if g == k)):
        rows = [(p, v) for g, p, v in lots if g == grp]
        by_group[grp] = {"lots": len(rows), "paved_acres": ac(sum(p for p, _ in rows)), "vacant_acres": ac(sum(v for _, v in rows)),
                         "room_for_people": sum(p + v for p, v in rows) * PEOPLE_M2, "assessed_land": lot_val[grp],
                         "assessed_land_an_acre": lot_val[grp] / ac(sum(p + v for p, v in rows))}
    tables = {
        "mapped_parking_acres": ac(sum(p.area for p in park)), "mapped_parking_on_parcels_acres": ac(all_paved),
        "parking_left_out_acres": {k: ac(v) for k, v in sorted(out.items(), key=lambda kv: -kv[1])},
        "before_the_lot_and_dry_tests": {"paved_acres": ac(sum(paved_by.values())), "vacant_unpaved_acres": ac(sum(vacant_by.values()))},
        "in_pieces_under_a_tenth_of_an_acre_acres": {k: ac(v) for k, v in small.items()},
        "below_the_2100_line_acres": {k: ac(v) for k, v in wet.items()},
        "lots": {"count": len(lots), "acres": ac(size.sum()), "paved_acres": ac(L[:, 0].sum()), "vacant_acres": ac(L[:, 1].sum()),
                 "median_acres": ac(float(np.median(size))), "room_for_people": size.sum() * PEOPLE_M2,
                 "room_for_homes": size.sum() * PEOPLE_M2 / HOME_PEOPLE,
                 "assessed_land": sum(lot_val.values()), "assessed_land_an_acre": sum(lot_val.values()) / ac(size.sum()),
                 "assessed_land_a_home_of_room": sum(lot_val.values()) / (size.sum() * PEOPLE_M2 / HOME_PEOPLE),
                 "assessed_land_on_taxable_parcels": lot_val_taxed,
                 "by_size": {name: {"lots": int(((ac(size) >= lo) & (ac(size) < hi)).sum()),
                                    "acres": ac(size[(ac(size) >= lo) & (ac(size) < hi)].sum())} for name, lo, hi in bands},
                 "by_who_holds_it": by_group},
        "people_an_acre_of_lot": PEOPLE_M2 * ACRE, "homes_an_acre_of_lot": PEOPLE_M2 * ACRE / HOME_PEOPLE}
    names = sorted({k for v in where.values() for k in v})
    lg = np.full((ny, nx), -1)
    for (a, b), v in where.items():
        lg[a, b] = names.index(v.most_common(1)[0][0])
    return grid, tables, dict(held), (names, lg), (val, val_taxed, dict(held_val))


def blocks(a):
    ny, nx = a.shape
    return a.reshape(ny // AGG, AGG, nx // AGG, AGG).sum((1, 3))


def play_grid(H, D):
    """A park or the country within ten minutes' walk of each square, as reach/unsprawled.py has it for today."""
    f, c = H["f"], H["c"]
    built = np.isin(c, [U.C["residential"], U.C["mixed"], U.C["commercial"]]) & (H["g"]["land"] >= 0.5)
    parks = np.array([[*twin.to_km(f, lo, la)] for p in D["park"] for la, lo in p["pts"]])
    d, _ = cKDTree(parks).query(H["pts"], distance_upper_bound=PLAY_M / 1000)
    near_park = (d <= PLAY_M / 1000).reshape(c.shape)
    keep = np.isin(c, [U.C["military"], U.C["industrial"]])
    wide = binary_opening((H["g"]["land"] >= 0.5) & ~keep & ~built, structure=U.disc(U.WIDE_R_CELLS))
    return near_park | (distance_transform_edt(~wide) * twin.CELL_KM * 1000 <= PLAY_M)


def setup():
    H, _ = U.load_all()
    lab = U.city_grid(H)
    nf = lab == U.CITY_ORDER.index("Norfolk")
    grid, tables, held, leagues, values = inventory(H)
    return H, nf, grid, tables, held, leagues, values


def prep():
    H, nf, grid, tables, _, _, _ = setup()
    f, X, Y = H["f"], H["X"], H["Y"]
    cap = grid * PEOPLE_M2
    capb = blocks(cap)
    have = {o["id"] for o in json.load(open(os.path.join(RU, "orig_today.json")))}
    orig = []
    for ci, cj in zip(*np.nonzero(capb >= MIN_CELL)):
        if f"{ci}_{cj}" in have:
            continue
        sl = (slice(ci * AGG, ci * AGG + AGG), slice(cj * AGG, cj * AGG + AGG))
        w = cap[sl]
        lon, lat = twin.to_lonlat(f, float((w * X[sl]).sum() / w.sum()), float((w * Y[sl]).sum() / w.sum()))
        orig.append(dict(id=f"{ci}_{cj}", lat=round(float(lat), 6), lon=round(float(lon), 6), pop=round(float(w.sum()), 1)))
    json.dump(orig, open(os.path.join(RU, "orig_norfolk_infill.json"), "w"))
    cfg = json.load(open(os.path.join(RU, "today.cfg.json")))
    cfg.update(name="Norfolk, cells with room and no residents", origins="output/reach_u/orig_norfolk_infill.json")
    json.dump(cfg, open(os.path.join(RU, "norfolk_infill.cfg.json"), "w"))
    print(json.dumps(tables, indent=1))
    print("cells with room:", int((capb >= MIN_CELL).sum()), "| of them with no residents today (new origins):", len(orig),
          "| room in cells too small to time:", round(float(capb[(capb > 0) & (capb < MIN_CELL)].sum())))


def score():
    H, nf, grid, tables, held, (lnames, lgrid), (val, val_taxed, held_val) = setup()
    f, pop, c, J = H["f"], H["pop"], H["c"], H["J"]
    ny, nx = pop.shape
    D = json.load(open(os.path.join(RAW, "reach", "dest", "51710.json")))
    viab = os.environ.get("VIAB", "density_viability.json")     # density_cars.py's car-light thresholds, as a sensitivity
    V = {k["kind"]: k["threshold_walk_people"] for k in json.load(open(os.path.join(OUT, viab)))["kinds"]}
    play = play_grid(H, D)
    mil_g = np.where(nf & (c == U.C["military"]), pop, 0.0)
    res_g = np.where(nf & (c != U.C["military"]), pop, 0.0)
    cap_g = grid * PEOPLE_M2
    busy_g = gaussian_filter(pop + J, U.SIGMA_KM / twin.CELL_KM)
    disc15 = U.disc(WALK15_M / 100).astype(float)
    discp = U.disc(PLAY_M / 100).astype(float)
    X, Y = H["X"], H["Y"]
    dest_xy = {k: np.array([twin.to_km(f, p["lon"], p["lat"]) for p in D[k]]) for k in ("grocery", "pharmacy", "clinic", "library")}
    lib_nf = 0
    for x, y in dest_xy["library"]:
        cx, cy = twin.cell_of(np.array([x]), np.array([y]))
        if 0 <= cx[0] < nx and 0 <= cy[0] < ny and nf[cy[0], cx[0]]:
            lib_nf += 1
    people = float(res_g.sum() + mil_g.sum())
    lib_people = people / lib_nf
    lp = os.path.join(OUT, "builders_ledger.json")
    PERMITS = json.load(open(lp))["the_work"]["today_a_year"]["by_city"]["Norfolk"]["homes"] if os.path.exists(lp) else None
    cell_of_sq = (np.arange(ny)[:, None] // AGG) * (nx // AGG) + (np.arange(nx)[None, :] // AGG)      # block number of each square
    STATE = {}                                                     # the last step's ground, for infill_norfolk_city.py
    SQ = {}                                                        # each step's result square by square, for pilots_norfolk.py

    def run(key):
        R = {o["id"]: o for o in json.load(open(os.path.join(RU, f"norfolk_infill{key}.json")))["bg"]}
        R.update({o["id"]: o for o in json.load(open(os.path.join(RU, f"today{key}.json")))["bg"]})
        resb, milb, capb = blocks(res_g), blocks(mil_g), blocks(cap_g)
        ids = [(ci, cj) for ci in range(ny // AGG) for cj in range(nx // AGG)
               if resb[ci, cj] + milb[ci, cj] + capb[ci, cj] > 0 and f"{ci}_{cj}" in R]
        I = np.array([ci * (nx // AGG) + cj for ci, cj in ids])
        flat = lambda b: b.ravel()[I]
        res, mil, cap = flat(resb), flat(milb), flat(capb)
        untimed = {"residents": float(resb.sum() + milb.sum() - res.sum() - mil.sum()), "room": float(capb.sum() - cap.sum())}
        share = lambda num, den: np.divide(flat(blocks(num)), flat(blocks(den)), out=np.zeros(len(I)), where=flat(blocks(den)) > 0)
        play_res, play_cap = share((res_g + mil_g) * play, res_g + mil_g), share(cap_g * play, cap_g)
        busy = share(busy_g * (cap_g + res_g + 1e-9), cap_g + res_g + 1e-9)
        o = [R[f"{ci}_{cj}"] for ci, cj in ids]
        oxy = np.array([twin.to_km(f, q["lon"], q["lat"]) for q in o])
        site = np.c_[share(cap_g * X, cap_g), share(cap_g * Y, cap_g)]
        site[cap <= 0] = oxy[cap <= 0]
        scx, scy = twin.cell_of(site[:, 0], site[:, 1])
        mins = {k: np.array([q[k] for q in o]) for k in RULE}
        routed = {k: mins[k] <= v for k, v in RULE.items()}
        routed["work"] = np.array([q["j45"] >= JOBS for q in o])
        base = np.all([routed[k] for k in routed], axis=0)
        fixed = routed["travel"] & routed["work"]
        dist = np.hypot(oxy[:, None, 0] - site[None, :, 0], oxy[:, None, 1] - site[None, :, 1]) * 1000   # cell origin to candidate site, m
        site_site = np.hypot(site[:, None, 0] - site[None, :, 0], site[:, None, 1] - site[None, :, 1]) * 1000
        n_exist = {k: np.array([len(x) for x in cKDTree(dest_xy[k]).query_ball_point(site, WALK15_M / 1000)]) for k in dest_xy}
        res_cell_g = lambda v: v[np.searchsorted(I, cell_of_sq.ravel()).clip(0, len(I) - 1)].reshape(ny, nx) * np.isin(cell_of_sq, I)

        def fill(S, room, parkless):
            """Everyone living outside S (and, with parkless, everyone in S with no park in reach) may move onto S's lots,
            busiest ground first."""
            pool = float(res[~S].sum()) + (float((res * (1 - play_res))[S].sum()) if parkless else 0.0)
            moved = np.zeros(len(I))
            left = pool
            for i in np.argsort(-busy):
                if S[i] and room[i] > 0 and left > 0:
                    moved[i] = min(room[i], left)
                    left -= moved[i]
            return moved, pool

        def place(S, moved, pool, kinds, public, capg, room, parkless):
            f_out = moved.sum() / pool if pool > 0 else 0.0
            frac = np.divide(moved, room, out=np.zeros(len(I)), where=room > 0)
            leaving = res_g * res_cell_g(np.where(S, 0.0, f_out))
            if parkless:
                leaving = leaving + res_g * ~play * res_cell_g(np.where(S, f_out, 0.0))
            P = pop - leaving + capg * res_cell_g(frac)
            Wg = convolve(P, disc15, mode="constant")
            W = Wg[scy.clip(0, ny - 1), scx.clip(0, nx - 1)]
            living = np.where(S, res + mil + moved, 0.0)
            ok, opened = {}, {}
            for k in kinds:
                L = RULE[k] * 60 * WALK
                covered = routed[k].copy()
                n_open = np.zeros(len(I))
                opened[k] = 0
                cand = S & (cap > 0)
                while True:
                    need = np.where(S & ~covered, living, 0.0)
                    gain = (dist <= L).T @ need                                  # people each site would bring within reach
                    if k in public:
                        viable = cand & (gain >= public[k])
                    else:
                        viable = cand & (W / (n_exist[k] + n_open + 1) >= V[SHOPS[k]])
                    gain = np.where(viable, gain, 0.0)
                    j = int(np.argmax(gain))
                    if gain[j] <= 0:
                        break
                    covered |= dist[:, j] <= L
                    n_open += site_site[:, j] <= WALK15_M
                    opened[k] += 1
                ok[k] = covered
            return ok, opened

        def settle(kinds, public, capg, move=True, parkless=False):
            room = flat(blocks(capg)) if move else np.zeros(len(I))
            S = fixed.copy()
            for k in RULE:
                if k not in kinds and k != "travel":
                    S &= routed[k]
            while True:
                moved, pool = fill(S, room, parkless)
                ok, opened = place(S, moved, pool, kinds, public, capg, room, parkless)
                new = S.copy()
                for k in kinds:
                    new &= ok[k]
                if (new == S).all():
                    return S, moved, opened, room, (moved.sum() / pool if pool > 0 else 0.0)
                S = new

        def pocket_parks(S, moved, room, capg, park_m2, until_none=False):
            """A pocket park on a lot wherever it brings more people within ten minutes of a park than its ground would house.
            With until_none, Aim for 100's own rule (reach/hundred.py rule 4): one at a time until no one is short, or no lot is
            left within reach of the people still short."""
            floor = 0.0 if until_none else park_m2 * PEOPLE_M2
            frac = np.divide(moved, room, out=np.zeros(len(I)), where=room > 0)
            inS = res_cell_g(S.astype(float)) > 0
            stay_g = (res_g + mil_g) * inS + capg * res_cell_g(frac)
            cand_g = inS & (grid >= park_m2)
            play_now = play.copy()
            n, lost = 0, 0.0
            yy, xx = np.ogrid[:ny, :nx]
            while True:
                gain = np.where(cand_g, convolve(stay_g * ~play_now, discp, mode="constant"), 0.0)
                j = np.unravel_index(int(np.argmax(gain)), gain.shape)
                if gain[j] <= floor:
                    break
                play_now |= (yy - j[0]) ** 2 + (xx - j[1]) ** 2 <= (PLAY_M / 100) ** 2
                cand_g[j] = False
                n += 1
                lost += park_m2 * PEOPLE_M2 * frac[np.searchsorted(I, cell_of_sq[j])]
            return play_now, n, lost

        SQ[key or "today"] = sq = {"square": I, "residents": res, "on_base": mil, "park_today": play_res,
                                   **{f"need_{k}": v for k, v in routed.items()}}
        last = {}
        tot = float(res.sum() + mil.sum())
        off_base = float(res.sum())
        homes = lambda p: {"people": p, "share_of_residents_off_the_base": p / off_base, "homes": p / HOME_PEOPLE,
                           "buildings_of_nine_homes": p / HOME_PEOPLE / BUILDING_HOMES, "acres_of_lots": p / PEOPLE_M2 / ACRE,
                           "share_of_the_lots": p / tables["lots"]["room_for_people"],
                           "years_at_norfolks_permit_pace": p / HOME_PEOPLE / PERMITS if PERMITS else None}
        out = {"cells": len(I), "people": tot, "people_off_the_base": off_base, "left_out_untimed": untimed}
        # 0. today
        p0 = float(((res + mil) * play_res * base).sum())
        need = {k: float(((res + mil) * routed[k]).sum() / tot) for k in routed}
        need["park"] = float(((res + mil) * play_res).sum() / tot)
        j45 = np.array([q["j45"] for q in o])
        order = np.argsort(j45)
        cum = np.cumsum((res + mil)[order])
        out["today"] = {"pass": p0 / tot, "pass_off_the_base": float((res * play_res * base).sum()) / off_base, "each_need": need,
                        "work_and_travel_both": float(((res + mil) * fixed).sum() / tot),
                        "on_military_land": {"people": float(mil.sum()), "pass": float((mil * play_res * base).sum() / mil.sum()),
                                             "each_need": {**{k: float((mil * routed[k]).sum() / mil.sum()) for k in routed},
                                                           "park": float((mil * play_res).sum() / mil.sum())},
                                             "median_jobs_in_45_minutes": float(np.median(np.repeat(j45[mil > 0], np.maximum(1, (mil[mil > 0] / 10).astype(int)))))},
                        "median_jobs_in_45_minutes": float(j45[order][np.searchsorted(cum, tot / 2)])}

        def finish(S, moved, room, capg, opened, f_out, park_m2=None, parkless=False, until_none=False, keep=False):
            play_now, n_parks, lost = (pocket_parks(S, moved, room, capg, park_m2, until_none) if park_m2 else (play, 0, 0.0))
            pr = share((res_g + mil_g) * play_now, res_g + mil_g)
            pc = share(capg * play_now, capg)
            spare = float((room[S] - moved[S]).sum())
            lost = max(0.0, lost - spare)
            last.update(passing=S * ((res + mil) * pr + moved * pc), passing_off=S * (res * pr + moved * pc), moved=moved.copy(),
                        in_play=S.copy(), share_leaving_the_rest=np.array(f_out))
            passing = float((S * ((res + mil) * pr + moved * pc)).sum()) - lost
            passing_off = float((S * (res * pr + moved * pc)).sum()) - lost
            inS = res_cell_g(S.astype(float)) > 0
            new_g = capg * res_cell_g(np.divide(moved, room, out=np.zeros(len(I)), where=room > 0))     # newcomers on each square
            if keep:
                STATE[key or "today"] = {"in_play": inS, "timed": np.isin(cell_of_sq, I),
                                         "leave": res_g * res_cell_g(np.where(S, 0.0, f_out)), "new": new_g}
            by_league = collections.Counter()
            for a, b in zip(*np.nonzero(new_g > 0)):
                by_league[lnames[lgrid[a, b]] if lgrid[a, b] >= 0 else "(no civic league)"] += float(new_g[a, b])
            used = res_cell_g(np.divide(moved, room, out=np.zeros(len(I)), where=room > 0)) * (capg > 0)   # share of each square's lot ground built on
            m2 = float((grid * used).sum())
            ground = {"acres": m2 / ACRE, "assessed_land": float((val * used).sum()),
                      "assessed_land_an_acre": float((val * used).sum()) / (m2 / ACRE) if m2 else None,
                      "assessed_land_a_home": float((val * used).sum()) / (float(moved.sum()) / HOME_PEOPLE) if moved.sum() else None,
                      "on_taxable_parcels": float((val_taxed * used).sum()),
                      "by_who_holds_it": {g: {"acres": float((held[g] * used).sum()) / ACRE, "assessed_land": float((held_val[g] * used).sum())}
                                          for g in tables["lots"]["by_who_holds_it"]}}
            return {"newcomers_by_civic_league_top_12": {k: v for k, v in by_league.most_common(12)}, "the_ground_the_homes_stand_on": ground,
                    "pass": passing / tot, "pass_off_the_base": passing_off / off_base, "moved": homes(float(moved.sum())),
                    "cells_in_play": int(S.sum()), "room_in_play": float(room[S].sum()),
                    "room_in_play_by_who_holds_it": {g: float((held[g] * inS * (capg > 0)).sum() * PEOPLE_M2) for g in tables["lots"]["by_who_holds_it"]},
                    "residents_already_there": float((res + mil)[S].sum()), "opened": opened, "pocket_parks": n_parks,
                    "pocket_park_acres": n_parks * (park_m2 or 0) / ACRE,
                    "still_failing": {"on_military_land": float((mil * ~S + mil * S * (1 - pr)).sum()),
                                      "in_play_with_no_park_in_ten_minutes": float((S * (res * (1 - pr) * (1 - (f_out if parkless else 0.0))
                                                                                         + moved * (1 - pc))).sum()) + lost,
                                      "off_the_base_outside_the_ground_in_play": float(res[~S].sum() * (1 - f_out))},
                    "outside_the_ground_in_play_today": {"residents_off_the_base": float(res[~S].sum()),
                                                         "of_them_short_of_work": float((res * ~S * ~routed["work"]).sum()),
                                                         "of_them_short_of_travel": float((res * ~S * ~routed["travel"]).sum()),
                                                         "of_them_short_of_each": {k: float((res * ~S * ~v).sum()) for k, v in routed.items()},
                                                         "of_them_with_work_and_travel": float((res * ~S * fixed).sum())}}

        shops, pub = ("grocery", "pharmacy", "clinic"), {"library": lib_people}
        # a. nobody moves: the shops today's density keeps open, a library branch and pocket parks
        S, moved, opened, room, fo = settle(shops + ("library",), pub, cap_g, move=False)
        out["nobody_moves_shops_and_parks_come_to_them"] = finish(S, moved, room, cap_g, opened, fo, PARK_M2)
        sq.update({f"nobody_moves_shops_and_parks_come_to_them_{a}": v for a, v in last.items()})
        # 1. homes on the lots where the test already passes
        pool1 = float(res.sum() - (res * play_res * base).sum())
        room1 = float((cap * base * play_cap).sum())
        m1 = min(pool1, room1)
        out["homes_where_the_test_passes"] = {"pass": (p0 + m1) / tot, "pass_off_the_base": (float((res * play_res * base).sum()) + m1) / off_base,
                                              "moved": homes(m1), "room": room1, "wanting_in": pool1}
        # 2. plus the shops the new density keeps open, on lots with a park in reach
        S, moved, opened, room, fo = settle(shops, {}, cap_g * play, parkless=True)
        out["plus_the_shops_the_density_keeps_open"] = finish(S, moved, room, cap_g * play, opened, fo, parkless=True)
        # 3. plus public things: a library branch and pocket parks, so every lot counts
        S, moved, opened, room, fo = settle(shops + ("library",), pub, cap_g)
        out["plus_public_things"] = finish(S, moved, room, cap_g, opened, fo, PARK_M2)
        out["plus_public_things_with_one_acre_parks"] = finish(S, moved, room, cap_g, opened, fo, ACRE)
        # Aim for 100's park rule: pocket parks until no one is short
        out["plus_public_things_parks_until_none_are_short"] = finish(S, moved, room, cap_g, opened, fo, PARK_M2, until_none=True,
                                                                      keep=True)
        sq.update({f"plus_public_things_parks_until_none_are_short_{a}": v for a, v in last.items()})
        sq["today_passing"] = (res + mil) * play_res * base
        sq["today_passing_off"] = res * play_res * base
        return out

    def save_squares(keys, path):
        np.savez_compressed(path, ny=ny, nx=nx, agg=AGG, floors=FLOORS,
                            **{f"{k or 'today'}__{a}": v for k in keys for a, v in SQ[k or "today"].items()})

    if os.environ.get("SWEEP"):                  # infill_norfolk_sweep.py: the same steps at other bus frequencies
        keys = os.environ["SWEEP"].split(",")
        sw = {k: run(k) for k in keys}
        json.dump(sw, open(os.path.join(OUT, os.environ.get("SWEEP_OUT", "infill_norfolk_sweep_runs.json")), "w"), indent=1)
        if os.environ.get("SQUARES"):              # each square's result at each step, for pilots_norfolk.py
            save_squares(keys, os.path.join(OUT, os.environ["SQUARES"]))
        if os.environ.get("SWEEP_STATE"):        # the last step's ground for each key, as the main run saves it
            np.savez_compressed(os.path.join(OUT, os.environ["SWEEP_STATE"]), norfolk=nf, residents=res_g.astype(np.float32),
                                on_base=mil_g.astype(np.float32), lots_m2=grid.astype(np.float32),
                                **{f"{k}_{a}": (v if v.dtype == bool else v.astype(np.float32))
                                   for k in keys for a, v in STATE[k].items()})
        for k in keys:
            b = sw[k]["plus_public_things_parks_until_none_are_short"]
            print(f"== {k}: pass off the base {b['pass_off_the_base']:.2%}; moved {b['moved']['people']:,.0f}")
        return
    res = {"what": "Norfolk alone: courtyard buildings on parking and vacant lots, and the car-free test.",
           "rules": {"people_a_square_metre_of_lot": PEOPLE_M2, "floors": FLOORS, "share_of_lot_built_on": COVER, "people_a_home": HOME_PEOPLE,
                     "lot_minimum_acres": MIN_LOT / ACRE, "dry_line_m": U.DRY_M, "jobs": JOBS, "minutes": RULE,
                     "walk_people_to_keep_open": {k: V[v] for k, v in SHOPS.items()}, "people_to_a_library_branch": lib_people,
                     "library_branches_in_norfolk": lib_nf, "pocket_park_acres": PARK_M2 / ACRE,
                     "homes_norfolk_permits_a_year_2019_to_2024": PERMITS},
           "norfolk": {"people": people, "on_military_land": float(mil_g.sum()),
                       "below_the_2100_line": float(((res_g + mil_g) * (np.nan_to_num(H["elev"], nan=-9) < U.DRY_M)).sum())},
           "inventory": tables, "todays_buses": run(""), "every_15_minutes": run("15")}
    json.dump(res, open(os.path.join(OUT, f"infill_norfolk{TAG}.json"), "w"), indent=1)
    if os.environ.get("SQUARES"):
        save_squares(("", "15"), os.path.join(OUT, os.environ["SQUARES"]))
    np.savez_compressed(os.path.join(OUT, f"infill_norfolk_state{TAG}.npz"), norfolk=nf, residents=res_g.astype(np.float32),
                        on_base=mil_g.astype(np.float32), lots_m2=grid.astype(np.float32),
                        **{f"{k}_{a}": (v if v.dtype == bool else v.astype(np.float32))
                           for k, st in (("todays_buses", STATE["today"]), ("every_15_minutes", STATE["15"])) for a, v in st.items()})
    for key in ("todays_buses", "every_15_minutes"):
        r = res[key]
        print(f"== {key}: {r['cells']} cells, {r['people']:,.0f} people ({r['people_off_the_base']:,.0f} off the base); today {r['today']['pass']:.1%}; "
              f"work and travel both {r['today']['work_and_travel_both']:.1%}; untimed {r['left_out_untimed']}")
        print("   each need:", {k: round(v, 3) for k, v in r["today"]["each_need"].items()})
        a = r["homes_where_the_test_passes"]
        print(f"   1. homes where it passes: {a['pass']:.1%}; room {a['room']:,.0f}, wanting in {a['wanting_in']:,.0f}; moved {a['moved']['people']:,.0f} = {a['moved']['homes']:,.0f} homes on {a['moved']['acres_of_lots']:,.0f} acres")
        for name in ("nobody_moves_shops_and_parks_come_to_them", "plus_the_shops_the_density_keeps_open", "plus_public_things", "plus_public_things_with_one_acre_parks"):
            b = r[name]; m = b["moved"]
            print(f"   {name}: {b['pass']:.1%} (off the base {b['pass_off_the_base']:.1%}); moved {m['people']:,.0f} = {m['homes']:,.0f} homes on {m['acres_of_lots']:,.0f} acres "
                  f"({m['share_of_the_lots']:.0%} of the lots; {m['years_at_norfolks_permit_pace'] or 0:.0f} years of permits); cells {b['cells_in_play']}, room {b['room_in_play']:,.0f}; "
                  f"opened {b['opened']}, parks {b['pocket_parks']} ({b['pocket_park_acres']:.0f} acres); still {({k: round(v) for k, v in b['still_failing'].items()})}")
        b = r["plus_public_things"]
        print("   outside the ground in play:", {k: (round(v) if isinstance(v, (int, float)) else v)
                                                   for k, v in b["outside_the_ground_in_play_today"].items()})
        print("   newcomers by league:", {k: round(v) for k, v in b["newcomers_by_civic_league_top_12"].items()})
        print("   room in play by holder:", {k: round(v) for k, v in b["room_in_play_by_who_holds_it"].items()})

if __name__ == "__main__":
    {"prep": prep, "score": score}[sys.argv[1]]()
