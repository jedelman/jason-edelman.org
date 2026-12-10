"""The 15-minute city test, on our layouts and on four cities.

Jason, 12-10: "let's connect this to the 15-minute cities literature - I believe we've designed one, or several".

Moreno et al. (2021, Smart Cities 4(1):93-111) define the 15-minute city as one where residents reach "six essential
urban social functions": living, working, commerce, healthcare, education and entertainment, "within a 15-min walking
or cycling distance". The paper gives no radius and no thresholds, so the test here is ours, kept close to its words
and to the rest of this study:

  commerce       a grocery
  healthcare     a pharmacy or a clinic
  education      a public school
  entertainment  a park, or (after the move) orchard or marsh given back as public green
  living         the home itself; always passes
  working        reported, not passed or failed: the paper names work but gives no test for it, and the median
                 resident's jobs within a 15-minute walk are reported beside it

A function passes when its nearest place is within 15 minutes: walking at 1.34 m/s, or cycling at 15 km/h, along
streets taken as 1.3 times the straight line, the same walking rule as the reach measure (reach.py).
"Every function" means the four that can fail.

Origins: for Hampton Roads' layouts, every populated 100 m square of the model (unsprawl.json), with the destinations
each needs run used (output/reach_u). For the four cities, census block group population centres inside the city,
with that city's destinations (raw/reach/dest), as on the reach page. The two methods are compared on Hampton Roads
today.

Writes output/fifteen.json.
"""
import base64, csv, gzip, json, os, sys
import numpy as np
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(DATA, "scripts"))
import twin  # noqa: E402

F = twin.FRAMES["hr"]
WALK, CIRC, BIKE = 1.34, 1.3, 15 / 3.6
R_WALK = 15 * 60 * WALK / CIRC          # metres in a straight line: 928
R_BIKE = 15 * 60 * BIKE / CIRC          # 2,885
FUNCS = ["commerce", "healthcare", "education", "entertainment"]


def unpack(s, dtype, shape):
    return np.frombuffer(gzip.decompress(base64.b64decode(s)), dtype=dtype).reshape(shape)


def xy(lat, lon):
    """Metres east and north of the Hampton Roads frame's centre. Elsewhere, of the city's own centre."""
    lat, lon = np.asarray(lat, float), np.asarray(lon, float)
    lat0 = float(np.mean(lat)) if XY0[0] is None else XY0[0]
    lon0 = float(np.mean(lon)) if XY0[1] is None else XY0[1]
    kx = 111320 * np.cos(np.radians(lat0))
    return np.c_[(lon - lon0) * kx, (lat - lat0) * 110570]


XY0 = [F["lat0"], F["lon0"]]


def pts(dest, key):
    if key == "park":
        return [tuple(p) for d in dest["park"] for p in d["pts"]]
    return [(d["lat"], d["lon"]) for d in dest[key]]


def nearest(origins, places):
    if not len(places):
        return np.full(len(origins), np.inf)
    d, _ = cKDTree(places).query(origins, k=1)
    return d


def score(O, w, dest, green_xy=None, jobs=None, masks=None):
    """O: origin coordinates in metres; w: people at each. Returns shares passing, walking and cycling."""
    P = {k: xy(*zip(*pts(dest, k))) if dest.get(k) else np.zeros((0, 2)) for k in
         ("grocery", "pharmacy", "clinic", "school", "park", "library", "childcare", "worship")}
    has_school = bool(dest.get("school"))
    green = P["park"] if green_xy is None or not len(green_xy) else np.vstack([P["park"], green_xy])
    d = dict(commerce=nearest(O, P["grocery"]),
             healthcare=np.minimum(nearest(O, P["pharmacy"]), nearest(O, P["clinic"])),
             education=nearest(O, P["school"]) if has_school else np.full(len(O), np.nan),
             entertainment=nearest(O, green))
    extra = dict(library=nearest(O, P["library"]), childcare=nearest(O, P["childcare"]),
                 worship=nearest(O, P["worship"]))
    tot = w.sum()
    out = {}
    for mode, r in (("walk", R_WALK), ("bike", R_BIKE)):
        ok = {k: d[k] <= r for k in FUNCS}
        F3 = [k for k in FUNCS if k != "education"]
        allok = np.logical_and.reduce([ok[k] for k in FUNCS])
        all3 = np.logical_and.reduce([ok[k] for k in F3])
        if masks is not None:
            masks[mode], masks[mode + "_but_school"] = allok, all3
        out[mode] = dict(every=round(float(w[allok].sum() / tot), 4) if has_school else None,
                         every_but_school=round(float(w[all3].sum() / tot), 4),
                         **{k: round(float(w[ok[k]].sum() / tot), 4) for k in FUNCS if has_school or k != "education"},
                         **{k: round(float(w[extra[k] <= r].sum() / tot), 4) for k in extra},
                         missing_only={k: round(float(w[(~ok[k]) & np.logical_and.reduce(
                             [ok[j] for j in FUNCS if j != k])].sum() / tot), 4) for k in FUNCS} if has_school else None)
        # minutes to the farthest of the four nearest places, people-weighted median
        worst = np.max(np.vstack([d[k] for k in (FUNCS if has_school else F3)]), axis=0) * CIRC / (WALK if mode == "walk" else BIKE) / 60
        order = np.argsort(worst)
        cum = np.cumsum(w[order]) / tot
        out[mode]["median_worst_min"] = round(float(worst[order][np.searchsorted(cum, 0.5)]), 1)
    if jobs is not None:
        J = xy(jobs[:, 0], jobs[:, 1])
        tree = cKDTree(J)
        cnt = np.array([jobs[ix, 2].sum() for ix in tree.query_ball_point(O, R_WALK)])
        order = np.argsort(cnt)
        cum = np.cumsum(w[order]) / tot
        out["jobs_within_15_walk_median"] = int(cnt[order][np.searchsorted(cum, 0.5)])
    out["people"] = int(round(tot))
    return out


def places(pop, m, ok):
    """The new city as separate places: groups of lived-in squares that touch (8 ways), each scored on its own."""
    from scipy import ndimage
    lab, n = ndimage.label(m, structure=np.ones((3, 3)))
    L = lab[m]
    people = np.bincount(L, weights=pop[m], minlength=n + 1)
    passing = np.bincount(L, weights=pop[m] * ok, minlength=n + 1)
    big = [i for i in range(1, n + 1) if people[i] >= 1000]
    share = {i: passing[i] / people[i] for i in big}
    sizes = sorted((int(round(people[i])) for i in big), reverse=True)
    return dict(groups=int(n), groups_1000_plus=len(big),
                people_in_1000_plus=round(float(sum(people[i] for i in big) / people[1:].sum()), 4),
                groups_90pct_pass=sum(1 for i in big if share[i] >= 0.9),
                people_in_90pct_groups=round(float(sum(people[i] for i in big if share[i] >= 0.9) / people[1:].sum()), 4),
                largest=sizes[:5], median_size=int(np.median(sizes)) if sizes else 0)


def model_layouts():
    U = json.load(open(os.path.join(DATA, "..", "unsprawl-hr", "unsprawl.json")))
    ny, nx = U["ny"], U["nx"]
    cls_names = U["classes"]
    xs = (np.arange(nx) + 0.5) * U["cell_km"] - twin.W_KM / 2
    ys = twin.H_KM / 2 - (np.arange(ny) + 0.5) * U["cell_km"]
    X, Y = np.meshgrid(xs * 1000, ys * 1000)
    RU = os.path.join(DATA, "output", "reach_u")
    dest_today = json.load(open(os.path.join(DATA, "raw", "reach", "dest", "51710.json")))
    res = {}
    for name, grid, dest, jobs in (("today", "today", dest_today, "jobs_today"),
                                   ("unsprawled", "after", "dest_unsprawled", "jobs_unsprawled"),
                                   ("hundred", "after", "dest_hundred", "jobs_unsprawled"),
                                   ("ten", "ten", "dest_ten", "jobs_ten")):
        pop = unpack(U[grid]["pop"], np.uint16, (ny, nx)) / U["pop_scale"]
        cls = unpack(U[grid]["classes"], np.uint8, (ny, nx))
        m = pop > 0
        O = np.c_[X[m], Y[m]]
        D = dest if isinstance(dest, dict) else json.load(open(os.path.join(RU, dest + ".json")))
        green = None
        if grid != "today":
            g = np.isin(cls, [cls_names.index("given back"), cls_names.index("marsh")])
            green = np.c_[X[g], Y[g]]
        J = np.array(json.load(open(os.path.join(RU, jobs + ".json"))), float)
        mk = {}
        res[name] = score(O, pop[m], D, green, J, mk)
        if grid != "today":
            res[name]["places"] = places(pop, m, mk["walk"])
            res[name]["places_but_school"] = places(pop, m, mk["walk_but_school"])
        print(name, json.dumps({k: res[name][k] for k in ("walk", "people")})[:400])
    return res


def cities():
    out = {}
    for c in ("hampton-roads", "norfolk", "richmond", "baltimore", "philadelphia"):
        cfg = json.load(open(os.path.join(HERE, "cities", c + ".json")))
        rows = []
        for f in cfg["cenpop"]:
            for r in csv.DictReader(open(os.path.join(DATA, f), encoding="utf-8-sig")):
                if r["STATEFP"] + r["COUNTYFP"] in cfg["fips"] and int(r["POPULATION"]) > 0:
                    rows.append((float(r["LATITUDE"]), float(r["LONGITUDE"]), int(r["POPULATION"])))
        rows = np.array(rows)
        XY0[0], XY0[1] = float(np.average(rows[:, 0], weights=rows[:, 2])), float(np.average(rows[:, 1], weights=rows[:, 2]))
        dest = json.load(open(os.path.join(DATA, cfg["dest"])))
        # the destinations file may cover more than the city; nearest-place distances are what matter
        out[c] = score(xy(rows[:, 0], rows[:, 1]), rows[:, 2], dest)
        out[c]["origins"] = len(rows)
        print(c, json.dumps(out[c]["walk"])[:300])
    XY0[0], XY0[1] = F["lat0"], F["lon0"]
    return out


if __name__ == "__main__":
    res = dict(rule=dict(walk_m_per_s=WALK, bike_km_per_h=15, circuity=CIRC, minutes=15,
                         straight_line_m=dict(walk=round(R_WALK), bike=round(R_BIKE)),
                         functions=dict(commerce="grocery", healthcare="pharmacy or clinic", education="public school",
                                        entertainment="park, or orchard and marsh given back")),
               layouts=model_layouts(), cities=cities())
    json.dump(res, open(os.path.join(DATA, "output", "fifteen.json"), "w"), indent=1)
