"""Six neighborhoods' week without a car, all measured the same way: who lives in a fifteen-minute walk, and how long each of the week's eight places takes them.

The region's test (upcycle_in_place.py) puts people on a 400 m grid and walks in straight lines with 30% added. Here everyone is put at a home, and the walks follow
real streets and paths (OpenStreetMap), to the places and to the bus stops. Past the map's edge, 3.2 km out, a walk is a straight line and 30% again. Buses come from
reach/reach.py: today's timetables, or the new map's (reach/from_lines.py). Each need takes the quicker of the walk and the bus.

Who counts: the 2020 census by block, shared among the block's homes by floor area. Left out, and counted in "left_out": blocks with more than eight people a home (a jail,
barracks, a care home); blocks a quarter or more of which is now a building site; and homes more than a half-hour's walk from the middle by street, which are across water.

    python3 scripts/places_week.py people                                       # from data/; a minute; homes and walks -> raw/places/week_PLACE.json
    python3 scripts/places_week.py ride today                                   # half a minute each; raw/places/ride_RUN.json
    python3 scripts/places_week.py ride new                                     # the new map: reach/from_lines.py feed today, first
    for n in 2 3 4; do SEED=$n python3 reach/from_lines.py add today none.json t$n; python3 scripts/places_week.py ride t$n; done     # the same map, other departure times; none.json is []
    python3 scripts/places_week.py write                                        # output/places.json

To try a line on top of the new map (Smithfield's was tried this way, four times over, because a bus every ten minutes needs more than one set of departure times):

    for n in 1 2 3 4; do SEED=$n python3 reach/from_lines.py add today reach/smithfield-line.json west$n; done
    TRIALS=1 python3 scripts/places_week.py people smithfield                   # again: the walks to the new stops
    for n in 1 2 3 4; do TRIALS=1 ONLY=smithfield python3 scripts/places_week.py ride west$n; done
    TRIALS=1 python3 scripts/places_week.py line smithfield west                # output/places_smithfield_line.json
"""
import collections, csv, glob, gzip, json, math, os, subprocess, sys, time
from multiprocessing import Pool
import numpy as np
sys.path.insert(0, "scripts")
from places import PLACES, COUNTY, K, KX, WALK_M, BOX_M, local, lonlat
SPEED, DETOUR, STOP_M = 1.34, 1.3, 800 * 1.3
OTHERS = ["t2", "t3", "t4"]                                              # the new map again with other departure times
LIMITS = {"grocery": 20, "pharmacy": 20, "clinic": 45, "library": 30, "worship": 30, "travel": 60, "park": 10}; JOBS = 25000
FOOT_NO = {"motorway", "motorway_link", "construction", "proposed", "raceway", "razed", "abandoned", "platform", "bus_stop", "corridor", "elevator", "rest_area", "services"}
HOMES = {"house", "residential", "detached", "apartments", "terrace", "semidetached_house", "static_caravan", "bungalow", "duplex", "houseboat", "cabin"}; NOT_HOMES = {"garage", "garages", "shed", "roof", "carport", "greenhouse", "parking", "ship", "service", "church", "school", "fire_station", "hangar", "storage_tank", "silo", "barn", "stadium", "grandstand", "bridge", "hospital", "kindergarten", "public", "government", "warehouse", "industrial"}
FEEDS = dict(hrt="raw/gtfs/feed", wata="raw/gtfs/wata", suffolk="raw/gtfs/suffolk")


def dests():
    """The region's places, with the two lists that come from federal registries instead of the map."""
    D = json.load(open("raw/reach/dest/whole.json"))
    for k, f in (("pharmacy", "pharmacy_places"), ("clinic", "doctor_places")): q = json.load(open(f"output/{f}.json")); D[k] = [dict(lat=p["lat"], lon=p["lon"], t={}) for p in q["list"]]
    D["travel"] = [p for p in D["travel"] if math.hypot((p["lat"] - 37.0225) * K, (p["lon"] + 76.4516) * KX) > 300]      # OpenStreetMap still has the old Newport News station; the trains left it in August 2024
    return D


def jobs():
    """Every job by block (LODES 2024), gathered to 400 m squares, within 60 km of downtown Norfolk."""
    at = {r["tabblk2020"]: (float(r["blklatdd"]), float(r["blklondd"])) for r in csv.DictReader(gzip.open("raw/lodes24/va_xwalk.csv.gz", "rt"))}; g = collections.defaultdict(lambda: [0, 0, 0])
    for r in csv.DictReader(gzip.open("raw/lodes24/va_wac_S000_JT00_2024.csv.gz", "rt")):
        la, lo = at[r["w_geocode"]]
        if math.hypot((la - 36.95) * K, (lo + 76.4) * KX) < 60000: n = int(r["C000"]); q = g[(int(la * K // 400), int(lo * KX // 400))]; q[0] += la * n; q[1] += lo * n; q[2] += n
    return [[round(a / n, 6), round(o / n, 6), n] for a, o, n in g.values()]


def stops():
    """Every stop a bus, train or boat in any of the runs uses, by feed."""
    out = {}
    for run, feeds in RUNS().items(): out[run] = [(f"{f}:{r['stop_id']}", float(r["stop_lat"]), float(r["stop_lon"])) for f, d in feeds.items() for r in csv.DictReader(open(d + "/stops.txt", encoding="utf-8-sig")) if r.get("stop_lat")]
    return out


def RUNS():
    r = dict(today=FEEDS); q = "raw/whole/"
    if os.path.exists(q + "lines_today/stops.txt"): r["new"] = dict(new=q + "lines_today", harbor=q + "harbor")
    for d in sorted(glob.glob(q + "lines_today_*/stops.txt")):
        if d.split("/")[-2][12:] in OTHERS or os.environ.get("TRIALS"): r[d.split("/")[-2][12:]] = dict(new=os.path.dirname(d), harbor=q + "harbor")        # trial lines on top of it
    return r


def people(slug):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import dijkstra; from scipy.spatial import cKDTree; import shapely; from shapely.geometry import Polygon, Point, shape; from shapely.strtree import STRtree; import shapefile
    t0 = time.time(); Q = json.load(open(f"raw/places/osm_{slug}.json")); xy = {}; idx = {}; pts = []; E = []
    def node(key, p):
        if key not in idx: idx[key] = len(pts); pts.append(p)
        return idx[key]
    for w in Q["ways"]:                                                     # the streets and paths a person can walk, cut into pieces of 25 m or less
        t = w["tags"]
        if "highway" not in t or t["highway"] in FOOT_NO or t.get("foot") in ("no", "private", "use_sidepath") or t.get("access") in ("no", "military") and t.get("foot") not in ("yes", "designated") or t.get("motorroad") == "yes" or t.get("area") == "yes": continue
        for (a, p), (b, q) in zip(zip(w["ids"], w["pts"]), zip(w["ids"][1:], w["pts"][1:])):
            d = math.dist(p, q); n = max(1, math.ceil(d / 25)); last = node(a, p)
            for i in range(1, n + 1): cur = node(b, q) if i == n else node((w["id"], a, b, i), [p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n]); E.append((last, cur, d / n)); last = cur
    P = np.array(pts); E = np.array(E); i, j = E[:, 0].astype(int), E[:, 1].astype(int); tree = cKDTree(P); big = None
    from scipy.sparse.csgraph import connected_components
    lab = connected_components(coo_matrix((E[:, 2], (i, j)), shape=(len(P),) * 2), directed=False)[1]; main = lab == np.bincount(lab).argmax(); T = np.flatnonzero(main); tree = cKDTree(P[T]); G0 = coo_matrix((np.maximum(E[:, 2], .01), (i, j)), shape=(len(P),) * 2).tocsr()
    def walk(src, off):
        """Meters on foot from every street node to the nearest of these points, each reached from its nearest street."""
        n = len(P); S = coo_matrix((np.maximum(off, .01), (np.zeros(len(src), int), src)), shape=(1, n)).tocsr(); from scipy.sparse import bmat; d = dijkstra(bmat([[G0, None], [S, coo_matrix((1, 1))]]).tocsr(), directed=False, indices=n); return d[:n]
    # homes
    R = shapefile.Reader("raw/tiger20/va/tl_2024_51_tabblock20.shp"); la0, lo0 = PLACES[slug]; box = [lo0 - 1500 / KX, la0 - 1500 / K, lo0 + 1500 / KX, la0 + 1500 / K]; B = []
    for sr in R.iterShapeRecords(bbox=box):
        r = sr.record
        if r["POP20"] == 0: continue
        g = shapely.make_valid(shape(sr.shape.__geo_interface__)); g = shapely.transform(g, lambda a: np.c_[(a[:, 0] - lo0) * KX, (a[:, 1] - la0) * K]); B.append((g, r["GEOID20"], r["POP20"], r["HOUSING20"]))
    near = [b for b in B if b[0].distance(Point(0, 0)) < WALK_M]; site = shapely.union_all([shapely.make_valid(Polygon(w["pts"])) for w in Q["ways"] if w["tags"].get("landuse") in ("construction", "brownfield") and len(w["pts"]) > 3] + [shapely.make_valid(Polygon(p["pts"])) for w in Q["rels"] if w["tags"].get("landuse") in ("construction", "brownfield") for p in w["parts"] if p["role"] == "outer" and len(p["pts"]) > 3])
    b_geo, b_tag = [], []
    for w in Q["ways"] + [dict(tags=r["tags"], pts=p["pts"]) for r in Q["rels"] for p in r["parts"] if p["role"] == "outer"]:
        t = w["tags"]
        if t.get("building") and t["building"] not in ("no",) and len(w["pts"]) > 3: g = Polygon(w["pts"]); g = g if g.is_valid else shapely.make_valid(g); b_geo.append(g); b_tag.append(t)
    cen = [g.representative_point() for g in b_geo]; ST = STRtree(cen); H = []; left = collections.Counter(); lim = 2 * WALK_M * DETOUR
    def floors(t):
        try: return max(1, float(t.get("building:levels")))
        except (TypeError, ValueError): return 3 if t.get("building") == "apartments" else 1
    for g, gid, pop, units in near:
        inside = ST.query(g, predicate="contains"); kinds = [(k, b_tag[k]["building"]) for k in inside]; pick = [k for k, t in kinds if t in HOMES] or [k for k, t in kinds if t == "yes" and b_geo[k].area > 60] or [k for k, t in kinds if t not in NOT_HOMES]
        rows = [(cen[k].x, cen[k].y, b_geo[k].area * floors(b_tag[k])) for k in pick] or [(*g.representative_point().coords[0], 1.0)]; tot = sum(r[2] for r in rows); rows = [(x, y, pop * a / tot, units * a / tot) for x, y, a in rows if math.hypot(x, y) <= WALK_M]; n = sum(r[2] for r in rows)
        if not n: continue
        if units == 0 or pop / units > 8: left["jails, barracks and care homes"] += n; continue
        if g.intersection(site).area > g.area / 4: left["homes torn down since"] += n; continue
        H += rows
    H = np.array(H); mid, hop = tree.query([0, 0]); d, k = tree.query(H[:, :2]); hk = T[k]; home = walk(np.array([T[hop]]), np.array([mid]))[hk] + d; far = home > lim; left["across the water"] += H[far, 2].sum(); H, hk, hd = H[~far], hk[~far], d[~far]; print(slug, f"{len(P)} street points, {H[:, 2].sum():.0f} people in {H[:, 3].sum():.0f} homes, {len(H)} buildings;", {k: round(v) for k, v in left.items()}, round(time.time() - t0), "s", flush=True)
    # walks to the week's places
    D = dests(); W = {}
    for need in LIMITS:
        if need == "park":                                                  # a park or a beach: the first street or path that touches it
            gs = [Polygon(w["pts"]) for w in Q["ways"] if (w["tags"].get("leisure") == "park" or w["tags"].get("natural") == "beach") and len(w["pts"]) > 3] + [Polygon(p["pts"]) for r in Q["rels"] if r["tags"].get("leisure") == "park" or r["tags"].get("natural") == "beach" for p in r["parts"] if p["role"] == "outer" and len(p["pts"]) > 3]
            u = shapely.union_all([shapely.make_valid(g) for g in gs]).buffer(15); shapely.prepare(u); on = np.flatnonzero(main & shapely.contains_xy(u, P[:, 0], P[:, 1])); W[need] = (walk(on, np.zeros(len(on)))[hk] + hd) if len(on) else np.full(len(H), 1e9); continue
        q = D[need]
        if need == "travel": q = [p for p in q if p["t"].get("aeroway") != "aerodrome" or p["t"].get("iata") in ("ORF", "PHF", "RIC")]
        X = np.array([local(slug, p["lon"], p["lat"]) for p in q]); inb = np.abs(X).max(1) < BOX_M; w = np.full(len(H), 1e9)
        if inb.any(): off, a = tree.query(X[inb]); w = walk(T[a], off)[hk] + hd
        if (~inb).any(): w = np.minimum(w, cKDTree(X[~inb]).query(H[:, :2])[0] * DETOUR)
        W[need] = w
    # homes gathered 60 m across for the buses, each group at its own home nearest the middle of it, with its street walks to every stop
    key = collections.defaultdict(list); [key[(int(x // 60), int(y // 60))].append(n) for n, (x, y) in enumerate(H[:, :2])]; O = []; of = np.zeros(len(H), int); S = {}; near_stop = {}
    allstops = stops()
    for run, L in allstops.items(): X = np.array([local(slug, lo, la) for _, la, lo in L]); m = np.abs(X).max(1) < 2600; off, a = tree.query(X[m]); ok = off < 60; S[run] = ([L[i][0] for i, o in zip(np.flatnonzero(m), ok) if o], T[a[ok]], off[ok]); w = walk(S[run][1], S[run][2])[hk] + hd; near_stop[run] = [round(float(v), 1) for v in w]
    for c, ns in sorted(key.items()): m = H[ns, :2].mean(0); best = ns[int(np.argmin(np.hypot(*(H[ns, :2] - m).T)))]; of[ns] = len(O); lo, la = lonlat(slug, *H[best, :2]); O.append(dict(id=f"{slug}/{len(O)}", lat=round(la, 6), lon=round(lo, 6), pop=round(float(H[ns, 2].sum()), 2), n=int(best), near={}))
    dd = dijkstra(G0, directed=False, indices=[hk[o["n"]] for o in O], limit=STOP_M)
    for run, (ids, at, off) in S.items():
        for o, row in zip(O, dd): v = row[at] + off + hd[o["n"]]; o["near"][run] = [[ids[q], round(float(v[q]) / SPEED)] for q in np.flatnonzero(v <= STOP_M)]
    json.dump(dict(homes=[[round(float(v), 3) for v in r] for r in H], origin=of.tolist(), walk={k: [round(min(float(v), 99999.0)) for v in w] for k, w in W.items()}, stop=near_stop, origins=O, left_out={k: round(float(v)) for k, v in left.items()}), open(f"raw/places/week_{slug}.json", "w")); print("  ", slug, len(O), "starting points,", round(time.time() - t0), "s", flush=True)


def ride(run, feeds):
    O = []
    for s in ([os.environ["ONLY"]] if os.environ.get("ONLY") else PLACES): O += [dict(id=o["id"], lat=o["lat"], lon=o["lon"], pop=o["pop"], near=o["near"][run]) for o in json.load(open(f"raw/places/week_{s}.json"))["origins"]]
    f = f"raw/places/{run}"; json.dump(O, open(f + "_origins.json", "w")); json.dump(jobs(), open("raw/places/jobs.json", "w")); json.dump(dests(), open("raw/places/dest.json", "w"))
    json.dump(dict(name="six places, " + run, fips=[], cenpop=[], lodes=[], feeds=feeds, dest="raw/places/dest.json", origins=f + "_origins.json", jobs="raw/places/jobs.json", dates=dict(weekday="2026-12-09", saturday="2026-12-12", sunday="2026-12-13")), open(f + "_cfg.json", "w"))
    print(subprocess.run([sys.executable, "-I", "reach/reach.py", f + "_cfg.json", f"raw/places/ride_{run}.json", os.environ.get("NP", "4")], capture_output=True, text=True).stdout[-300:])


def wmed(v, w): o = np.argsort(v); c = np.cumsum(w[o]); return float(v[o][np.searchsorted(c, c[-1] / 2)])


def reached(s, run):
    """Each home's minutes to each place, its jobs, and which of the eight it gets to in time; None if the run isn't timed yet."""
    q = json.load(open(f"raw/places/week_{s}.json")); of = np.array(q["origin"]); f = [f"raw/places/ride_{r_}.json" for r_ in ([run] + OTHERS if run == "new" else [f"west{n}" for n in (1, 2, 3, 4)] if run == "west" else [run])]
    if not all(map(os.path.exists, f)): print("no", f); return None
    sets = [{b["id"]: b for b in json.load(open(g))["bg"]} for g in f]; ids = [f"{s}/{i}" for i in range(len(q["origins"]))]; M = {}
    if any(i not in R for R in sets for i in ids): return None
    rows = [{k: float(np.mean([R[i][k] for R in sets])) for k in [*LIMITS, "j45", "j60"]} for i in ids]        # a bus every ten minutes is late for you or early by the luck of the draw: the mean of four draws
    for k in LIMITS: w = np.array(q["walk"][k]) / SPEED / 60; M[k] = w if k == "park" else np.minimum(w, np.array([b[k] for b in rows])[of])
    J, J60 = (np.array([b[k] for b in rows])[of] for k in ("j45", "j60")); ok = {k: M[k] <= LIMITS[k] for k in LIMITS}; ok["jobs"] = J >= JOBS; return q, M, J, J60, ok


def counts(s, run):
    """How many of the week's eight places each home reaches."""
    return sum(v.astype(int) for v in reached(s, run)[4].values())


def tell(s, runs):
    """What each run does for one place."""
    q = json.load(open(f"raw/places/week_{s}.json")); H = np.array(q["homes"]); of = np.array(q["origin"]); pop, units = H[:, 2], H[:, 3]; r = dict(people=round(pop.sum()), homes=round(units.sum()), left_out=q["left_out"])
    for run in runs:
        got = reached(s, run)
        if got is None: continue
        _, M, J, J60, ok = got; n = sum(v.astype(int) for v in ok.values()); all8 = n == 8; most = np.all([ok[k] for k in ok if k not in ("park", "library")], 0)
        r[run] = dict(whole_week=round(100 * pop[all8].sum() / pop.sum(), 1), whole_week_with_a_park_and_a_library_close_by=round(100 * pop[most].sum() / pop.sum(), 1), minutes={k: round(wmed(M[k], units), 1) for k in LIMITS}, on_foot={k: round(wmed(np.array(q["walk"][k]) / SPEED / 60, units), 1) for k in LIMITS}, jobs=round(wmed(J.astype(float), units)),
                      inside={k: round(100 * pop[v].sum() / pop.sum(), 1) for k, v in ok.items()}, places_in_reach=round(float((n * pop).sum() / pop.sum()), 2), stop=round(wmed(np.array(q["stop"][run]) / SPEED / 60, units), 1))
        r[run]["jobs_in_an_hour"] = round(wmed(J60, units))
    return r


def line(s, tag):
    """A trial line for one place, over its sets of departure times."""
    runs = sorted(r for r in RUNS() if r.startswith(tag) and r[len(tag):].isdigit()); r = tell(s, runs); L = json.load(open(f"raw/whole/lines_today_{runs[0]}.json")); L = L[0] if isinstance(L, list) else L; v = [r[k] for k in runs]
    out = dict(what=f"One more line for {s} on top of the new map, every ten minutes, 6 am to 10 pm, each way. Minutes for the middle home, a figure for each of {len(runs)} sets of departure times. See scripts/places_week.py.", line={k: L[k] for k in L if k not in ("path", "stops")},
               minutes={k: [q["minutes"][k] for q in v] for k in LIMITS}, jobs=[q["jobs"] for q in v], jobs_in_an_hour=[q.get("jobs_in_an_hour") for q in v], stop=[q["stop"] for q in v], whole_week=[q["whole_week"] for q in v], inside={k: [q["inside"][k] for q in v] for k in v[0]["inside"]})
    json.dump(out, open(f"output/places_{s}_line.json", "w"), indent=1); print(json.dumps(out)[:1500])


def write():
    out = dict(what="Six neighborhoods' week without a car. See scripts/places_week.py.", limits=LIMITS, jobs=JOBS, places={})
    for s in PLACES: out["places"][s] = tell(s, ("today", "new"))
    json.dump(out, open("output/places.json", "w"), indent=1)
    for s, r in out["places"].items():
        print(s, r["people"], r["homes"], r["left_out"])
        for run in ("today", "new"):
            if run in r: v = r[run]; print("   ", run, {k: f"{v['minutes'][k]} ({v['inside'][k]:.0f}%)" for k in LIMITS}, "jobs", v["jobs"], f"({v['inside']['jobs']:.0f}%)", "week", v["whole_week"], v["whole_week_with_a_park_and_a_library_close_by"], "stop", v["stop"])


if __name__ == "__main__":
    what = sys.argv[1]
    if what == "people":
        with Pool(3) as p: list(p.imap_unordered(people, sys.argv[2:] or PLACES, chunksize=1))
    elif what == "ride": ride(sys.argv[2], RUNS()[sys.argv[2]])
    elif what == "line": line(*sys.argv[2:4])
    else: write()
