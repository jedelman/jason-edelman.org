"""A gradient of density: what should height follow, and how steep should it be?

Jason (12-11): "So should buildings - 4 floors is an average. We should be running a gradient of density and height
should follow density."

The five-floor layout (unsprawl.py rules 8 to 10) stays as it is: the same city squares, the same fifth of them park,
the same people. Only the height changes. Until now every built square carried five floors (356 people). Here each
built square gets its own height, and the average over the built squares stays five, which is four over the city's
ground with its parks counted. A square's people are 71.2 a floor, as before.

Two questions, tried apart.

What height follows (the source). Each built square gets a score, and height rises with the score's rank:
  the middle      how much city lies within a 15-minute walk: tall in the thick of each piece of city, low at its
                  edges, by the country and at the tips of the fingers.
  today's centres the model's own "busy" score, today's people and jobs smoothed over 600 m: tall where the region's
                  centres already are.
  the work        jobs within about 1.5 km after the move, the bases, shipyards and hospitals that stay put
                  included: tall next to the work.
  the rapid line  nearness to a stop of Aim for 100's rapid lines (reach/hundred.py, five floors).
  the park front  nearness to a park's edge: tall facing the parks, low behind.
  the middle, each piece its own   the middle again, but ranked inside each separate piece of city of 100 squares or
                  more (smaller pieces stay at five floors), so every piece has its own centre and its own low edge.
  the middle, half and half        the average of the two ranks: one region, many centres.
  each piece its own, scaled       every piece ranked on its own, whatever its size, and each keeps its own people
                  (its average stays five). A piece smaller than one 15-minute walk has no middle to speak of, so
                  its range is narrowed in proportion (a piece half a walk's size runs half as far from five).
                  This is unsprawl.py's rule 11.
  the walk, settled   height follows the people within a walk, and the people follow the height: repeated until it
                  stops moving (the middle is its first step).

How steep (the shape). Height runs from a low to a high along the rank, bent so the average is five:
  3 to 8, 2 to 10, 2 to 16, and 4 to 12 (walk-ups nearly everywhere, a few towers).
And two stepped shapes, in case the elevator is the line that matters: "4 and 8" (three squares in four at four
floors, the top quarter at eight) and "3, 4 and 9" (a fifth at three, three fifths at four, a fifth at nine and a half).
A square's height is an average over its buildings, so it needn't be whole.

For each: the kinds of place a 15-minute walk keeps (density_viability.py's thresholds) for the edge resident, the
quarter, the median and the top tenth; who has a bookstore, a hardware store and a supermarket within a walk; how
many people live in squares averaging four floors or fewer (no elevator needed, if that is where the line is) and
six or more; how far a home is from a park; jobs within a walk; and people within 400 m of a rapid stop.
First order: jobs, shops, parks and the bus network are left where the five-floor layout put them.

What it costs to build (added after the building-code reading, README "What a floor costs"). No law puts an elevator
in an apartment building at any height; what steps is the construction type: light wood frame to three storeys, rated
wood frame to four, ordinary wood (Type III) to five, five wood floors on a concrete podium to six or seven, then mass
timber or concrete. Each shape is priced on the ICC's national valuation table for apartments (BUILD, dollars a
square foot; the ICC says it is a national average and not an estimating guide, so read the shapes against each
other, not the dollars). A square averaging 5.3 floors is taken as buildings of five and six storeys. Eight storeys
and up are priced twice: mass timber (the table's one Type IV column) and concrete (Type I-B, I-A above twelve).
And four shapes stepped at the code's own lines: "4 and 7", "4 and 6", "3 and 7", "4, 5 and 8", each piece its own.

    python3 data/scripts/height_gradient.py [--grids]     # after unsprawl.py; writes data/output/height_gradient.json
"""
import json, os, sys
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, label
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import twin
import unsprawl
from unsprawl_spectra import unpack, walkshed, wpct

DATA = os.path.join(HERE, "..")
P4 = json.load(open(os.path.join(DATA, "..", "unsprawl-hr", "unsprawl.json")))
U5 = json.load(open(os.path.join(DATA, "output", "unsprawl_five.json")))
V = json.load(open(os.path.join(DATA, "output", "density_viability.json")))
shape = (U5["ny"], U5["nx"])
CL = {n: i for i, n in enumerate(U5["classes"])}
pop5 = unpack(U5["five"]["pop"], np.uint16, shape).astype(float) / U5["pop_scale"]
cls5 = unpack(U5["five"]["classes"], np.uint8, shape)
jobs5 = unpack(U5["five"]["jobs"], np.uint32, shape).astype(float)
pop0 = unpack(P4["today"]["pop"], np.uint16, shape).astype(float) / P4["pop_scale"]
built = np.isin(cls5, [CL["residential"], CL["mixed"]]) & (pop5 > 0)
park = cls5 == CL["park"]
n, movers = int(built.sum()), float(pop5[built].sum())
A_FLOOR = movers / n / unsprawl.FLOORS_5                                  # people a floor a square: 71.2
KIND = {k["kind"]: k["threshold_walk_people"] for k in V["kinds"] if k["threshold_walk_people"]}
thr = np.array(sorted(KIND.values()))
MARK = ["Supermarket", "Pharmacy", "Bakery", "Hardware store", "Bookstore"]
SHAPES = {"3 to 8": (3, 8), "2 to 10": (2, 10), "2 to 16": (2, 16), "4 to 12": (4, 12),
          "4 and 8": [(0.75, 4.0), (1.0, 8.0)], "3, 4 and 9": [(0.2, 3.0), (0.8, 4.0), (1.0, 9.5)]}
# stepped at the building code's own lines (each averages five): rated wood frame to four storeys, five wood floors on
# a one- or two-storey concrete podium for six or seven, light frame and one stair to three, mass timber to eight
CODE_SHAPES = {"4 and 7": [(2 / 3, 4.0), (1.0, 7.0)], "4 and 6": [(0.5, 4.0), (1.0, 6.0)],
               "3 and 7": [(0.5, 3.0), (1.0, 7.0)], "4, 5 and 8": [(0.45, 4.0), (0.85, 5.0), (1.0, 8.0)]}
# ICC Building Valuation Data, Group R-2, dollars a square foot, as carried in two 2026 city fee schedules (Hermiston,
# Oregon, effective 4/1/2026; Irvine, California). A national average; "not intended to be used as an estimating guide".
BUILD = {"V-B": 158.18, "V-A": 165.63, "III-A": 188.69, "IV": 208.85, "I-B": 229.09, "I-A": 239.24}
SQFT = 10.7639


def storey_cost(s, concrete):
    """Dollars a square foot for a building of s storeys, by the cheapest construction type the Virginia code (2021
    IBC, Table 504.4, sprinklered R-2) allows at that height. Six and seven: Type III-A on a Type I-A podium (510.2)."""
    if s <= 3: return BUILD["V-B"]
    if s == 4: return BUILD["V-A"]
    if s == 5: return BUILD["III-A"]
    if s in (6, 7): return ((s - 5) * BUILD["I-A"] + 5 * BUILD["III-A"]) / s
    if concrete: return BUILD["I-B"] if s <= 12 else BUILD["I-A"]
    return BUILD["IV"]                                                    # IV-C to 8, IV-B to 12, IV-A to 18


def build_cost(fl):
    """Floor area by storeys for built squares of mean height fl (a square of 5.3 is buildings of five and six), and
    what it costs a square foot with the tall end in mass timber and in concrete."""
    lo = np.floor(fl + 1e-9); a = fl - lo                                 # share of the square's ground at lo + 1 storeys
    area = {}
    for s_, w_ in ((lo, lo * (1 - a)), (lo + 1, (lo + 1) * a)):
        for k_ in np.unique(s_):
            area[int(k_)] = area.get(int(k_), 0.0) + float(w_[s_ == k_].sum())
    tot = sum(area.values())
    band = lambda f_: round(sum(v for k_, v in area.items() if f_(k_)) / tot, 3)
    usd = [sum(v * storey_cost(k_, c) for k_, v in area.items()) / tot for c in (False, True)]
    return dict(dollars_a_sq_ft=dict(mass_timber_above_seven=round(usd[0], 1), concrete_above_seven=round(usd[1], 1)),
                against_five_everywhere=[round(u / BUILD["III-A"] - 1, 3) for u in usd],
                against_four_everywhere=[round(u / BUILD["V-A"] - 1, 3) for u in usd],
                floor_area_in_buildings_of=dict(three_or_fewer=band(lambda k_: k_ <= 3), four=band(lambda k_: k_ == 4),
                                                five=band(lambda k_: k_ == 5), six_or_seven=band(lambda k_: k_ in (6, 7)),
                                                eight_or_more=band(lambda k_: k_ >= 8)))


def rapid_stops():
    f = twin.FRAMES["hr"]
    # Aim for 100's rapid lines as drawn for five floors on every built square (kept apart: hundred_lines_five.json
    # is redrawn for whatever layout the model now holds)
    L = json.load(open(os.path.join(DATA, "output", "reach_u", "hundred_lines_five_flat.json")))["rapid"]
    pts = np.array([p for line in L for p in line])
    x, y = twin.to_km(f, pts[:, 1], pts[:, 0])
    return np.unique(np.c_[np.round(x, 3), np.round(y, 3)], axis=0)


def centres_km():
    x = (np.arange(shape[1]) + 0.5) * twin.CELL_KM - twin.W_KM / 2
    y = twin.H_KM / 2 - (np.arange(shape[0]) + 0.5) * twin.CELL_KM
    return np.meshgrid(x, y)


X, Y = centres_km()
STOPS = rapid_stops()
D_STOP = cKDTree(STOPS).query(np.c_[X.ravel(), Y.ravel()])[0].reshape(shape) * 1000          # metres
D_PARK = np.maximum(distance_transform_edt(~park) * 100 - 50, 0)                              # metres to a park's edge
J0 = unsprawl.jobs_grid(twin.FRAMES["hr"])
SOURCES = {
    "the middle": walkshed(built.astype(float)),
    "today's centres": gaussian_filter(pop0 + J0, unsprawl.SIGMA_KM / twin.CELL_KM, mode="constant"),
    "the work": gaussian_filter(jobs5, 1.5 / twin.CELL_KM, mode="constant"),
    "the rapid line": -D_STOP,
    "the park front": -D_PARK,
}


def rank(score, within=None):
    """Each built square's rank by score, 0 to 1: among all built squares, or inside its own group (`within`)."""
    r = np.full(shape, np.nan)
    if within is None:
        v = score[built]; rr = np.empty(n)
        rr[np.argsort(v, kind="stable")] = (np.arange(n) + 0.5) / n
        r[built] = rr
        return r
    for t in np.unique(within[built]):
        m = built & (within == t); v = score[m]
        r[m] = (np.argsort(np.argsort(v, kind="stable"), kind="stable") + 0.5) / len(v) if t >= 0 else np.nan
    return r


def floors(r, shp, mean=unsprawl.FLOORS_5):
    """Height from a rank grid (NaN: five floors). A pair (lo, hi) is a curve bent so the mean is `mean`; a list of
    (upto, floors) is steps."""
    rb = r[built]; ok = ~np.isnan(rb); fb = np.full(n, float(mean))
    if isinstance(shp, tuple):
        lo, hi = shp
        g = (hi - lo) / (mean - lo) - 1                                   # mean of lo + (hi - lo) r^g is lo + (hi - lo)/(g + 1)
        fb[ok] = lo + (hi - lo) * rb[ok] ** g
    else:
        ups = np.array([u for u, _ in shp]); fl = np.array([f_ for _, f_ in shp])
        fb[ok] = fl[np.searchsorted(ups, rb[ok], side="left").clip(max=len(fl) - 1)]
    fb *= mean / fb.mean()                                                # exact, after the grid's rounding of ranks
    f = np.zeros(shape); f[built] = fb
    return f


def pieces(min_squares=100):
    """Separate pieces of city (built and park squares touching, corners too). -1: a piece too small for a centre."""
    lab, k = label(built | park, structure=np.ones((3, 3)))
    size = np.bincount(lab.ravel())
    return np.where(size[lab] >= min_squares, lab, -1), size[1:]


def scaled(shp, score=None):
    """unsprawl.py's rule 11, on this script's grids (so the two can be checked against each other). With a score,
    the same rule following something other than the middle."""
    return unsprawl.height_floors(built, park, shp, score=score)


def settled(shp, rounds=40):
    """Height follows the people within a walk, people follow height: iterate from the middle."""
    r = rank(SOURCES["the middle"]); f = floors(r, shp)
    for i in range(rounds):
        p = np.where(built, f * A_FLOOR, np.where(park, 0.0, pop5))
        f2 = floors(rank(walkshed(p)), shp)
        moved = float(np.abs(f2 - f)[built].mean())
        f = f2
        if moved < 0.01:
            break
    return f, i + 1, round(moved, 3)


def measure(f):
    p = np.where(built, f * A_FLOOR, np.where(park, 0.0, pop5))           # the bases' residents stay as they are
    W = walkshed(p); m = built
    w, pw, fl = W[m], p[m], f[m]
    cnt = np.searchsorted(thr, w, side="right").astype(float)
    JW = walkshed(jobs5)[m]
    share = lambda mask: round(float(pw[mask].sum() / pw.sum()), 3)
    everyone = p > 0                                                      # the bases' residents too, as in density_viability.py
    cnt_all = np.searchsorted(thr, W[everyone], side="right").astype(float)
    return dict(
        kinds_everyone=wpct(cnt_all, p[everyone]),
        floors=dict(low=round(float(fl.min()), 1), high=round(float(fl.max()), 1),
                    squares=wpct(fl, np.ones_like(fl)), people=wpct(fl, pw)),
        people_in_squares_of=dict(four_floors_or_fewer=share(fl <= 4.05), three_or_fewer=share(fl <= 3.05),
                                  six_or_more=share(fl >= 6.0), eight_or_more=share(fl >= 8.0)),
        squares_of=dict(four_floors_or_fewer=round(float((fl <= 4.05).mean()), 3), six_or_more=round(float((fl >= 6.0).mean()), 3)),
        walk_people=wpct(w, pw), kinds=wpct(cnt, pw), kinds_mean=round(float((cnt * pw).sum() / pw.sum()), 2),
        has={k: share(w >= KIND[k]) for k in MARK},
        m_to_a_park=wpct(D_PARK[m], pw), within_150_m_of_a_park=share(D_PARK[m] <= 150),
        jobs_within_a_walk=wpct(JW, pw), within_400_m_of_a_rapid_stop=share(D_STOP[m] <= 400),
        floors_by_distance_to_a_rapid_stop={str(c): round(float(fl[(D_STOP[m] <= c)].mean()), 2) for c in (200, 400, 800)},
        build=build_cost(fl),
    )


def main():
    out = dict(built_squares=n, movers=round(movers), people_a_floor_a_square=round(A_FLOOR, 2),
               rapid_stops=int(len(STOPS)), rules={})
    flat = np.where(built, float(unsprawl.FLOORS_5), 0.0)
    out["rules"]["five floors everywhere"] = measure(flat)
    G = {}
    for sname, score in SOURCES.items():
        for shname, shp in SHAPES.items():
            G[f"{sname}, {shname}"] = floors(rank(score), shp)
    PC, sizes = pieces()
    out["pieces"] = dict(count=int(len(sizes)), with_a_centre=int((sizes >= 100).sum()),
                         squares_in_them=int(sizes[sizes >= 100].sum()), largest=[int(x) for x in np.sort(sizes)[::-1][:8]])
    r_all, r_own = rank(SOURCES["the middle"]), rank(SOURCES["the middle"], PC)
    r_half = np.where(np.isnan(r_own), np.nan, (r_all + r_own) / 2)
    for shname in ("3 to 8", "2 to 10", "2 to 12"):
        G[f"each piece its own, scaled, {shname}"] = scaled(SHAPES.get(shname, (2, 12)))
    for sname in ("today's centres", "the work", "the rapid line", "the park front"):   # rule 11 following something else
        G[f"each piece its own, scaled, following {sname}, 2 to 10"] = scaled((2, 10), SOURCES[sname])
    mix = lambda a_, b_: rank(SOURCES[a_]) + rank(SOURCES[b_])
    G["each piece its own, scaled, following the middle and today's centres, 2 to 10"] = scaled((2, 10), np.nan_to_num(mix("the middle", "today's centres")))
    G["each piece its own, scaled, following the middle and the work, 2 to 10"] = scaled((2, 10), np.nan_to_num(mix("the middle", "the work")))
    for shname in ("3 to 8", "2 to 10", "4 and 8", "3, 4 and 9"):
        G[f"the middle, each piece its own, {shname}"] = floors(r_own, SHAPES[shname])
        G[f"the middle, half and half, {shname}"] = floors(rank(np.nan_to_num(r_half, nan=0.5)), SHAPES[shname])
        f, it, mv = settled(SHAPES[shname])
        G[f"the walk, settled, {shname}"] = f
        out.setdefault("settled", {})[shname] = dict(rounds=it, last_move_floors=mv)
    for shname, shp in CODE_SHAPES.items():                               # stepped at the code's lines, each piece its own
        G[f"the middle, each piece its own, {shname}"] = floors(r_own, shp)
    G["four floors everywhere, no park (the four-floor model)"] = None
    for name, f in G.items():
        if f is None:                                                     # priced only: every square of the four-floor city at four
            out["rules"][name] = dict(build=build_cost(np.full(10, 4.0)))
            continue
        out["rules"][name] = measure(f)
    out["build_table"] = dict(BUILD, source="ICC Building Valuation Data, R-2, as carried in two 2026 city fee schedules",
                              six="five Type III-A floors on one Type I-A", seven="five Type III-A floors on two Type I-A")
    json.dump(out, open(os.path.join(DATA, "output", "height_gradient.json"), "w"), indent=1)
    if "--grids" in sys.argv:
        np.savez_compressed(os.path.join(DATA, "output", "height_gradient_grids.npz"), built=built, park=park, cls=cls5,
                            **{k.replace(" ", "_").replace(",", "").replace("'", ""): v.astype(np.float32) for k, v in G.items() if v is not None})
    print("built squares", n, "movers", round(movers), "people a floor a square", round(A_FLOOR, 1), "rapid stops", len(STOPS))
    print("pieces", out["pieces"], "settled", out["settled"])
    print(f"{'rule':44}{'all p10/25/50':>14}{'kinds p10/25/50/75/90':>24}{'mean':>6}{'supermkt':>9}{'bakery':>7}{'hardw':>6}{'books':>6}"
          f"{'<=4 fl':>7}{'>=6':>5}{'>=8':>5}{'park m':>7}{'<=150':>6}{'jobs walk':>10}{'rapid400':>9}{'fl@200':>7}")
    for name, R in out["rules"].items():
        if "kinds" not in R:
            continue
        k, h, s = R["kinds"], R["has"], R["people_in_squares_of"]
        ke = R["kinds_everyone"]
        print(f"{name[:76]:78}{ke['p10']:6.0f}{ke['p25']:4.0f}{ke['p50']:4.0f}{k['p10']:6.0f}{k['p25']:4.0f}{k['p50']:4.0f}{k['p75']:4.0f}{k['p90']:4.0f}{R['kinds_mean']:8.1f}"
              f"{h['Supermarket']:9.0%}{h['Bakery']:7.0%}{h['Hardware store']:6.0%}{h['Bookstore']:6.0%}"
              f"{s['four_floors_or_fewer']:7.0%}{s['six_or_more']:5.0%}{s['eight_or_more']:5.0%}"
              f"{R['m_to_a_park']['p50']:7.0f}{R['within_150_m_of_a_park']:6.0%}{R['jobs_within_a_walk']['p50']:10,.0f}"
              f"{R['within_400_m_of_a_rapid_stop']:9.0%}{R['floors_by_distance_to_a_rapid_stop']['200']:7.1f}")


if __name__ == "__main__":
    main()
