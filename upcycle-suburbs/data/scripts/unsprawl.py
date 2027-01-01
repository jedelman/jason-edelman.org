"""Hampton Roads unsprawled: the same people at four floors, in fingers of city and country, and what it does to the car-free test.

The transform, rule by rule (each one a choice, written down so it can be changed):

1. The same people. Everyone in the Hampton Roads frame moves, except those living on military land.
2. Four floors. Every lived 100 m square holds the same number of people, at most FLOORS_K (285). That's the downtown
   massing's density (street-smarts /downtown/: 446 people a hectare of city lots at 40 m² of floor each, nearly every
   block at four floors) over a square's whole ground, streets included (blocks are 0.64 of the land there). Jason,
   12-08: "I'm aiming for 4 stories max."
3. Only on ground that's already built on: squares that are homes, mixed or shops today. No field or forest is built
   over. Bases, yards, ports and industry keep their land.
4. Only on ground that stays dry at high tide in 2100: mean elevation (USGS 3DEP, 1 arc-second, NAVD88) at least
   DRY_M. DRY_M is mean higher high water at Sewells Point (NOAA, 1983-2001 epoch: 0.349 m above NAVD88), carried to
   2005 at the gauge's trend (1.9 in/decade, 1927-2025: +0.063 m), plus NOAA's 2022 Intermediate-High rise at Sewells
   Point from 2005 to 2100 (1.69 m), the curve Virginia's Coastal Resilience Master Plan plans by. Storms aren't in it.
5. Where the region is busiest now: squares are ranked by today's residents and jobs (LODES 2024) within about a
   kilometre (a Gaussian, sigma 600 m), and the city goes on the busiest.
6. Ten minutes from the country (A Pattern Language's CITY COUNTRY FINGERS, bent to the ground; Jason, 12-08: "the
   reality in the ground always supersedes any kind of rigid metric"): every lived square is within half a mile
   (HALF_MILE_M) of country at least WIDE_R_CELLS*2 squares across (about half a mile; Alexander asks for a mile, sized
   to working farms). Country is all the land that isn't city, bases, yards, ports or industry, plus the rivers and
   the bay (water bodies of 1 km² or more); creeks and ponds under about 400 m count as part of the country around
   them. Where squares fail, the lowest-lying of them go back first (AGRICULTURAL VALLEYS) and the city is placed again
   on what's left, until every square passes.
7. Built ground that isn't city is given back: homes, shops and offices. Their food shops and jobs move to the nearest
   square of the new city. What the ground becomes is shown in two kinds: dry ground, where Jason would plant oak and
   pecan (12-08), and ground under the 2100 line, which goes to marsh.

Then the car-free test (a frequent stop and a food shop within 500 m), in steps:
  a. today's service: today's HRT stops and frequencies, and today's mapped food shops;
  b. every route frequent: every stop with a morning bus counts as frequent (today's routes and stops);
  c. shops follow people: today's food shops stay, and new ones go one at a time on the lived square that brings the
     most residents within 500 m, until there are as many as Barcelona has per resident or every lived square is
     covered (a grocer's siting, which flatters);
  d. both b and c.
Each step is run on today's map and on the unsprawled one.

Ten floors (Jason, 12-09: "a tokyo density simulation - up to 10 stories, same parameters otherwise"): the whole
layout is laid out again with FLOORS_K10 people a square and every other rule the same. FLOORS_K10 is FLOORS_K scaled
by what the first downtown massing's own rules hold at ten floors against four (street-smarts commit 6cc8b09: a 15 m
ring of homes round each block at every floor, mews behind it at one floor fewer, shops on the arterials' ground
floors, 85% of floor usable, 40 m² a person): 973,323 people against 360,805, so 285 x 2.698 = 769. The page draws it
as a second right-hand map and compares the two.

Five floors, a fifth of it park (Jason, 12-11: "we get 20% parkland if we bump up to 5 floors. SOLD."), laid out as a
third layout beside the other two. Three more rules, on top of rules 1 to 7 at four floors:

8. Five floors, a fifth of the city park. The four-floor city's ground stays the city's ground. PARK_SHARE of its
   squares become park and their people move onto the rest, so a built square holds FLOORS_K / (1 - PARK_SHARE) = 356
   people: the same buildings on the same footprint, one floor taller. Everyone still has the same people within a
   walk, to first order (data/scripts/weave.py).
9. Parks are clustered, and so are buildings (Jason, 12-11: "Parks should be clustered, honestly, so should
   buildings"). Each PARK_TILE_KM square of the city gives up the PARK_SHARE of its squares that lie lowest against the
   ground around them (elevation less its mean within about 500 m), so every neighbourhood has its park, the park
   follows the old creek beds and swales, and the built squares stay together between them. Jobs and food shops on
   park squares move to the nearest built square. data/scripts/park_clusters.py tries the other groupings.
10. Every street is planted (Jason, 12-11: "Let's add it"; "we're commoning the city"). A street is 20 m wide every
   100 m (STREET_SHARE of a built square). PLANTED of it is trees and planting, in common, and the rest stays hard for
   buses, bikes, deliveries and fire engines. The low end of PLANTED is the built example: Barcelona's four green
   axes, on the Eixample's 20 m streets, plant 12% of the street on average, with 1,512 trees on 4.8 km of axis
   (STREET_TREES_KM; Ajuntament de Barcelona, Superilla Barcelona, presentation of 14.09.2022: "carrers amb una mitja
   del 12%", "Arbres proposta: 1.512", "4 EIXOS VERDS (4,8 km d'Eix Verd)"). The high end, a third, is ours and has no
   built example behind it.
11. A gradient of density, and height follows it (Jason, 12-11: "4 floors is an average. We should be running a
   gradient of density and height should follow density"). Five floors is the average over the built squares, which
   is four over the city's ground with its parks counted. Inside each separate piece of city, a square's height
   rises with how much built city lies within a 15-minute walk of it: GRADIENT's low at the piece's edge, by the
   orchard, and its high in the piece's middle. Every piece keeps its own average of five, so the gradient moves
   nobody from one piece of city to another. A piece smaller than one walk's circle has no middle to speak of, and
   its range is narrowed in proportion. A square's height is the average of its buildings and needn't be whole;
   a square's people are its floors times the same people a floor as before. data/scripts/height_gradient.py tries
   the other things height could follow (the whole region's middle, today's centres, the work, the rapid line, the
   park front) and other shapes.
12. Each city keeps its own people (Jason, 12-11: "Letting people stay in their city is worth the added cost").
   The seven cities are independent, each with its own council, tax roll and zoning. Rules 2 to 4 ranked the busiest
   dry built ground across the whole frame, which moved 230,000 people out of five cities and into two. Now each
   city houses its own residents on its own busiest dry built ground: rule 4's ranking runs inside each city, for the
   squares its own people need. Every city has the ground. A city that ran out would send the rest to the busiest
   ground left anywhere (none does). Each 100 m square takes the city of the nearest census point (block groups'
   population centres, Census 2020, and LODES workplace blocks): good away from the lines, approximate along them.
   Squares outside the seven (York County, Poquoson, Isle of Wight) keep their own people the same way. Parks (rule
   9) and the gradient's pieces (rule 11) still take no notice of the lines, so a few thousand people end up over
   one. data/scripts/unsprawl_power.py runs the layout with and without this rule.
The park rule is switched on with park_share; at 0 the transform is rules 1 to 7 exactly. The gradient and rule 12
come with the parks; gradient=None gives five floors on every built square, and home=None ranks the whole frame.

Five variants (the dry line on NOAA's Intermediate and High
curves, sigma 0.4 and 1.5 km, ranking by residents alone, Alexander's full mile of country, no fingers at all, and
the page's first version: Barcelona's spread of densities with no fingers) are run too, to see how much the rules move
the answer.

Writes data/output/unsprawl.json (stats) and unsprawl-hr/unsprawl.json (what the page at /upcycle-suburbs/unsprawl-hr/ draws).
The five-floor layout goes to data/output/unsprawl_five.json (stats and grids, in the page file's shape) and stays off
the page until the pages are rewritten for it.
The elevation tiles go in raw/twin/dem/ (USGS 3DEP 1 arc-second; n37w076, n37w077, n38w076, n38w077):
    https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1/TIFF/current/<tile>/USGS_1_<tile>.tif

    python3 data/scripts/unsprawl.py        # after analyze_twin.py's inputs exist (a few minutes)
"""
import csv
import glob
import json
import math
import os

import numpy as np
import pandas as pd
import rasterio
from rasterio.windows import from_bounds
from scipy.ndimage import binary_closing, binary_opening, distance_transform_edt, gaussian_filter, label
from scipy.signal import fftconvolve
from scipy.spatial import cKDTree

import analyze_twin as A
import twin

HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, "../output")
PAGE = os.path.join(HERE, "../../unsprawl-hr/unsprawl.json")         # served at /upcycle-suburbs/unsprawl-hr/
DRY_M = round(0.349 + 0.063 + 1.69, 2)                                 # 2.10 m NAVD88
SIGMA_KM = 0.6
FLOORS_K = 285.0                                                       # people a 100 m square at four floors
FLOORS_K10 = round(FLOORS_K * 973323 / 360805)                         # the same massing rules at ten floors: 769
HALF_MILE_M = 804.7                                                    # ten minutes' walk
WIDE_R_CELLS = 3.55                                                    # country a 7-square disc fits: about half a mile
MILE_R_CELLS = 7.55                                                    # Alexander's mile, for comparison
PARK_SHARE = 0.2                                                       # rule 8: a fifth of the city's ground is park
FLOORS_5 = 5                                                           # so FLOORS_K / (1 - PARK_SHARE) a built square
PARK_TILE_KM = 1.0                                                     # rule 9: each kilometre square gives up its own low ground
PLANTED = (0.12, 1 / 3)                                                # rule 10: share of a street planted: Barcelona's green axes as built; ours
STREET_TREES_KM = 1512 / 4.8                                           # rule 10: street trees a km, Barcelona's four green axes (315)
STREET_M = 20.0                                                        # a street's width, as the Eixample's
ROOM_M2, USABLE, BLOCK_SHARE = 40.0, 0.85, 0.64                        # the massing: rooms a person, rooms per floor area, blocks per square
STREET_SHARE = round(1 - BLOCK_SHARE, 2)                               # a 20 m street every 100 m
GRADIENT = (2.0, 10.0)                                                 # rule 11: floors at a piece's edge and at its middle
WALK_M = 928.0                                                         # a 15-minute walk (density_viability.py's)
CITIES = {"51700": "Newport News", "51650": "Hampton", "51740": "Portsmouth", "51710": "Norfolk",     # rule 12
          "51550": "Chesapeake", "51810": "Virginia Beach", "51800": "Suffolk"}
CITY_ORDER = ["Newport News", "Hampton", "Suffolk", "Portsmouth", "Norfolk", "Chesapeake", "Virginia Beach", "Elsewhere"]
if twin.WHOLE:
    CITIES.update({"51735": "Poquoson", "51199": "York County", "51095": "James City County", "51830": "Williamsburg"})
    CITY_ORDER[-1:] = ["Poquoson", "York County", "James City County", "Williamsburg", "Elsewhere"]
CLASSES = A.CLASSES + ["given back", "marsh"]                          # given back: dry ground, oak and pecan
CLASSES5 = CLASSES + ["park"]                                          # park: a park inside the city (rule 8)
C = {k: i for i, k in enumerate(CLASSES5)}


def elevation(f):
    """Mean bare-earth elevation of each 100 m square, m NAVD88 (NaN where there's no land pixel)."""
    s, w, n, e = twin.bbox(f, pad_km=0.2)
    tot = np.zeros((twin.NY, twin.NX))
    cnt = np.zeros((twin.NY, twin.NX))
    for p in sorted(glob.glob(os.path.join(A.TW, "dem", "USGS_1_*.tif"))):
        with rasterio.open(p) as r:
            b = r.bounds
            if b.right < w or b.left > e or b.top < s or b.bottom > n:
                continue
            win = from_bounds(max(w, b.left), max(s, b.bottom), min(e, b.right), min(n, b.top), r.transform).round_offsets().round_lengths()
            a = r.read(1, window=win)
            tr = r.window_transform(win)
            nod = r.nodata
        rows, cols = np.nonzero(a != nod)
        lon = tr.c + (cols + 0.5) * tr.a
        lat = tr.f + (rows + 0.5) * tr.e
        x, y = twin.to_km(f, lon, lat)
        cx, cy = twin.cell_of(x, y)
        ok = (cx >= 0) & (cx < twin.NX) & (cy >= 0) & (cy < twin.NY)
        np.add.at(tot, (cy[ok], cx[ok]), a[rows[ok], cols[ok]])
        np.add.at(cnt, (cy[ok], cx[ok]), 1)
    with np.errstate(invalid="ignore"):
        return np.where(cnt > 0, tot / cnt, np.nan)


def jobs_grid(f):
    """LODES 2024 jobs (all, by workplace block) on the grid. LODES has no uniformed military."""
    w = pd.read_csv(os.path.join(A.RAW, "lodes24", "va_wac_S000_JT00_2024.csv.gz"), dtype={"w_geocode": str},
                    usecols=["w_geocode", "C000"])
    b = pd.read_csv(os.path.join(A.RAW, "lodes_blocks.csv"), dtype={"block": str})
    d = w.merge(b, left_on="w_geocode", right_on="block")
    x, y = twin.to_km(f, d.lon.values, d.lat.values)
    cx, cy = twin.cell_of(x, y)
    ok = (cx >= 0) & (cx < twin.NX) & (cy >= 0) & (cy < twin.NY)
    J = np.zeros((twin.NY, twin.NX))
    np.add.at(J, (cy[ok], cx[ok]), d.C000.values[ok])
    return J


def load(key):
    f = twin.FRAMES[key]
    g = dict(np.load(os.path.join(A.TW, f"grid_{key}{twin.TAG}.npz")))
    X, Y = A.centres(f)
    pop, _ = A.rescale(key, g["pop"])
    P = A.osm_pois(key)
    LU = A.osm_landuse(key)
    c = A.classify(g, pop, P, LU, X, Y)
    T = json.load(open(os.path.join(A.TW, f"transit_{key}.json")))
    return f, g, X, Y, pop, P, c, T


def within(xy, pts, km=A.WALK_KM):
    if len(xy) == 0:
        return np.zeros(len(pts), bool)
    d, _ = cKDTree(xy).query(pts, distance_upper_bound=km)
    return d <= km


def place_shops(pts, w, pre_xy, n_new_max, km=A.WALK_KM):
    """Shops at pre_xy stay. New ones go one at a time on the square (of pts) that brings the most residents not yet
    within km of a shop, until n_new_max are placed or no one is left out. Returns the new shops' indices into pts."""
    tree = cKDTree(pts)
    covered = np.zeros(len(pts), bool)
    if len(pre_xy):
        d, _ = cKDTree(pre_xy).query(pts, distance_upper_bound=km)
        covered = d <= km
    nbrs = tree.query_ball_point(pts, km)
    gain = np.array([w[nb][~covered[nb]].sum() for nb in nbrs])
    new = []
    while len(new) < n_new_max:
        i = int(np.argmax(gain))
        if gain[i] <= 0:
            break
        new.append(i)
        newly = [j for j in nbrs[i] if not covered[j]]
        covered[newly] = True
        for j in set(k for q in newly for k in nbrs[q]):        # only squares near the newly covered can lose gain
            nb = nbrs[j]
            gain[j] = w[nb][~covered[nb]].sum()
    return np.array(new, int)


def life(pop, X, Y, stops, freq_xy, food_xy, J=None):
    """What a resident lives with: the test, neighbours within a five-minute walk, the walk to food, jobs nearby."""
    pts = np.c_[X.ravel(), Y.ravel()]
    w = pop.ravel()
    people = w.sum()
    near = dict(frequent_stop=within(freq_xy, pts), any_stop=within(stops, pts), food_shop=within(food_xy, pts))
    near["both"] = near["frequent_stop"] & near["food_shop"]
    near["any_stop_and_food"] = near["any_stop"] & near["food_shop"]
    out = {k: round(float(w[v].sum() / people), 3) for k, v in near.items()}
    k400 = (np.add.outer(np.arange(-4, 5) ** 2, np.arange(-4, 5) ** 2) <= 16).astype(float)   # 400 m disc of squares
    from scipy.ndimage import convolve
    nb = convolve(pop, k400, mode="constant")
    out["neighbours_400m"] = round(float((pop * nb).sum() / people))
    d, _ = cKDTree(food_xy).query(pts)
    o = np.argsort(d)
    cw = np.cumsum(w[o])
    out["food_median_m"] = round(float(d[o][np.searchsorted(cw, people / 2)]) * 1000)
    if J is not None:
        r = 30                                                  # 3 km disc of squares
        yy, xx = np.mgrid[-r:r + 1, -r:r + 1]
        disc = ((xx ** 2 + yy ** 2) <= r * r).astype(float)
        from scipy.signal import fftconvolve
        j3 = fftconvolve(J, disc, mode="same")
        out["jobs_3km"] = round(float((pop * j3).sum() / people))
    return out, near


def route_km_in_reach(T, pop, km=A.WALK_KM):
    """Length of HRT's routes that runs within km of a square where people live (5+), each route counted once (its
    longer direction). What a frequent network over that ground would have to run."""
    X, Y = A.centres(twin.FRAMES["hr"])
    lived = pop >= A.LIVED
    tree = cKDTree(np.c_[X[lived], Y[lived]])
    tot = 0.0
    for r in T["routes"]:
        best = 0.0
        for line in r["lines"]:
            p = np.array(line)
            seg = np.diff(p, axis=0)
            L = np.hypot(seg[:, 0], seg[:, 1])
            mid = p[:-1] + seg / 2
            d, _ = tree.query(mid, distance_upper_bound=km)
            best = max(best, float(L[d <= km].sum()))
        tot += best
    return round(tot, 1)


def disc(r):
    k = int(math.ceil(r))
    yy, xx = np.mgrid[-k:k + 1, -k:k + 1]
    return (xx ** 2 + yy ** 2) <= r * r


def country_wide(H, city, wide_r=WIDE_R_CELLS):
    """Country wide enough to count (rule 6): land that isn't city or kept, plus big water and the creeks inside it,
    opened with a disc so only pieces the disc fits survive."""
    c, land = H["c"], H["g"]["land"] >= 0.5
    keep = np.isin(c, [C["military"], C["industrial"]])
    water = (c == C["water"]) | ~land
    lab, _ = label(water)
    km2 = np.bincount(lab.ravel()) * twin.CELL_KM ** 2
    km2[0] = 0
    big = np.isin(lab, np.flatnonzero(km2 >= 1.0))
    cl = land & ~keep & ~city
    cl = cl | (water & binary_closing(cl, structure=disc(2.02), border_value=1)) | big
    return binary_opening(cl, structure=disc(wide_r))


def near_country(H, city, wide_r=WIDE_R_CELLS):
    """Metres from each square to the nearest wide-enough country."""
    return distance_transform_edt(~country_wide(H, city, wide_r)) * twin.CELL_KM * 1000


def low_ground(H):
    """How low each square lies against the ground within about 500 m: elevation less its Gaussian mean (sigma 5
    squares), lightly smoothed. Lowest along the old creek beds and swales."""
    e = H["elev"]
    e = np.where(np.isnan(e), np.nanmin(e), e)
    return gaussian_filter(e - gaussian_filter(e, 5), 1.2)


def park_squares(H, city, share=PARK_SHARE, tile_km=PARK_TILE_KM):
    """Rule 9: the squares of `city` that become park. Each square is ranked by low_ground among the city squares of
    its own tile (tile_km on a side), and the lowest-ranked `share` of the city goes to park."""
    yy, xx = np.mgrid[0:city.shape[0], 0:city.shape[1]]
    t = int(round(tile_km / twin.CELL_KM))
    tile = (yy // t) * 10000 + xx // t
    low = low_ground(H)
    rank = np.full(city.shape, np.inf)
    for q in np.unique(tile[city]):
        m = city & (tile == q)
        v = low[m]
        rank[m] = (np.argsort(np.argsort(v, kind="stable"), kind="stable") + 0.5) / len(v)
    park = np.zeros(city.shape, bool)
    park.ravel()[np.argsort(rank.ravel(), kind="stable")[:int(round(share * city.sum()))]] = True
    return park


def height_floors(chosen, park, lo_hi=GRADIENT, mean=FLOORS_5, score=None):
    """Rule 11: a gradient of density, and height follows it. Each built square's floors, averaging `mean` over the
    built squares of every separate piece of city, so the gradient moves nobody from one piece to another.

    Inside a piece (built and park squares that touch, corners too), height rises with how much built city lies
    within a 15-minute walk of the square: lo floors at the piece's edge, hi at its middle, along the rank, bent so the
    piece averages `mean`. A piece smaller than one walk's circle has no middle to speak of, so its range is narrowed
    in proportion to its size."""
    lo, hi = lo_hi
    g = (hi - lo) / (mean - lo) - 1                                     # lo + (hi - lo) r^g averages lo + (hi - lo) / (g + 1)
    k = disc(WALK_M / 1000 / twin.CELL_KM).astype(float)
    mid = fftconvolve(chosen.astype(float), k, mode="same") if score is None else score   # score: for height_gradient.py's trials
    lab, n_lab = label(chosen | park, structure=np.ones((3, 3)))
    size = np.bincount(lab.ravel())
    f = np.zeros(chosen.shape)
    for t in range(1, n_lab + 1):
        m = chosen & (lab == t)
        nb = int(m.sum())
        if not nb:
            continue
        r = (np.argsort(np.argsort(mid[m], kind="stable"), kind="stable") + 0.5) / nb
        a = min(1.0, size[t] / k.sum())
        v = mean + a * (lo + (hi - lo) * r ** g - mean)
        f[m] = v * mean / v.mean()
    return f


def city_grid(H):
    """Rule 12: each square's city (an index into CITY_ORDER), by the nearest census point. Kept on H."""
    if "city" not in H:
        f = H["f"]
        s, w, n, e = twin.bbox(f, pad_km=3)
        raw = os.path.join(HERE, "..", "raw")
        ref, fips = [], []
        for r in csv.DictReader(open(os.path.join(raw, "cenpop", "CenPop2020_Mean_BG51.txt"), encoding="utf-8-sig")):
            la, lo = float(r["LATITUDE"]), float(r["LONGITUDE"])
            if s <= la <= n and w <= lo <= e:
                ref.append(twin.to_km(f, lo, la)); fips.append(r["STATEFP"] + r["COUNTYFP"])
        for r in csv.DictReader(open(os.path.join(raw, "lodes_blocks.csv"))):
            la, lo = float(r["lat"]), float(r["lon"])
            if s <= la <= n and w <= lo <= e:
                ref.append(twin.to_km(f, lo, la)); fips.append(r["block"][:5])
        _, i = cKDTree(np.array(ref)).query(H["pts"])
        H["city"] = np.array([CITY_ORDER.index(CITIES.get(fips[j], "Elsewhere")) for j in i]).reshape(H["c"].shape)
    return H["city"]


def city_quotas(H, k):
    """Rule 12: the squares each city needs for its own residents off the bases, summing to the model's count of
    squares exactly (largest remainder)."""
    lab = city_grid(H)
    mov = np.where(H["c"] == C["military"], 0.0, H["pop"])
    people = np.array([mov[lab == q].sum() for q in range(len(CITY_ORDER))])
    n_cells = int(math.ceil(people.sum() / k))
    want = people / people.sum() * n_cells
    q = np.floor(want).astype(int)
    for j in np.argsort(want - q)[::-1][:n_cells - q.sum()]:
        q[j] += 1
    return lab, {i: int(v) for i, v in enumerate(q) if v > 0}


def transform(H, B, dry_m=DRY_M, sigma_km=SIGMA_KM, use_jobs=True, k=FLOORS_K, wide_r=WIDE_R_CELLS, barcelona=False,
              park_share=0.0, gradient="rule", home="rule"):
    """Rules 1-7 of the docstring, and rules 8, 9 and 11 when park_share is set (gradient=None: no rule 11). k=None or barcelona=True: Barcelona's spread
    instead of four floors; wide_r=None: no fingers. Returns the new population grid, the new classes, the squares
    people live on and a summary. With parks, the squares people live on are the built ones, and the park squares are
    the ones of class "park".

    home is rule 12: "rule" (the default) switches it on with the parks, like the gradient; None ranks the whole
    frame; or (labels, quota), a grid of numbers and the squares each number needs for its own people. Each city then
    takes its own busiest dry built ground and nobody crosses a city line, unless a city runs out, when the rest go
    to the busiest ground left anywhere (info["home_short"])."""
    c, pop, g, elev, J = H["c"], H["pop"], H["g"], H["elev"], H["J"]
    elev0 = np.nan_to_num(elev, nan=-9)
    stay = c == C["military"]
    movers = float(pop[~stay].sum())
    if barcelona:                                                       # the page's first version
        lived_b = np.isin(B["c"], [C["residential"], C["mixed"]])
        vals_b = np.sort(B["pop"][lived_b])[::-1]
        n_cells = int(round(lived_b.sum() * movers / B["pop"][lived_b].sum()))
        dens = np.quantile(vals_b, 1 - (np.arange(n_cells) + 0.5) / n_cells)    # Barcelona's curve, densest first
    else:
        n_cells = int(math.ceil(movers / k))
        dens = np.ones(n_cells)
    if isinstance(home, str):                                           # rule 12 comes with the parks
        home = city_quotas(H, k) if (home == "rule" and park_share and not barcelona) else None
    dens *= movers / dens.sum()
    built = np.isin(c, [C["residential"], C["mixed"], C["commercial"]]) & (g["land"] >= 0.5)
    dry = elev0 >= dry_m
    eligible = built & dry
    busy = gaussian_filter(pop + (J if use_jobs else 0), sigma_km / twin.CELL_KM, mode="constant")

    short = {}

    def place(allowed):
        if home is None:
            order = np.argsort(np.where(allowed, busy, -1).ravel(), kind="stable")[::-1][:n_cells]
            assert allowed.ravel()[order].all(), "not enough dry built ground"
            ch = np.zeros(c.shape, bool)
            ch.ravel()[order] = True
            return order, ch
        lab, quota = home
        assert sum(quota.values()) == n_cells and not barcelona
        b_, ch = busy.ravel(), np.zeros(c.shape, bool)
        short.clear()
        for q, n in quota.items():
            idx = np.flatnonzero((allowed & (lab == q)).ravel())
            take = idx[np.argsort(b_[idx], kind="stable")[::-1][:n]]
            ch.ravel()[take] = True
            if len(take) < n:
                short[q] = n - len(take)
        if short:
            idx = np.flatnonzero((allowed & ~ch).ravel())
            take = idx[np.argsort(b_[idx], kind="stable")[::-1][:sum(short.values())]]
            assert len(take) == sum(short.values()), "not enough dry built ground"
            ch.ravel()[take] = True
        return np.flatnonzero(ch.ravel()), ch

    allowed, rounds = eligible.copy(), 0
    order, chosen = place(allowed)
    while wide_r:                                                       # rule 6, low ground back first
        bad = chosen & (near_country(H, chosen, wide_r) > HALF_MILE_M)
        if not bad.any():
            break
        e = np.where(bad, elev0, np.inf)
        n = min(int(bad.sum()), max(10, int(0.05 * bad.sum())))
        allowed &= ~(bad & (elev0 <= np.partition(e.ravel(), n - 1)[n - 1]))
        order, chosen = place(allowed)
        rounds += 1
    new = np.where(stay, pop, 0.0)
    new.ravel()[order] = dens
    nc = c.copy()
    back = np.isin(c, [C["residential"], C["mixed"]] + ([] if barcelona else [C["commercial"]])) & ~chosen  # v1: shops stay
    nc[back] = C["given back"]
    nc[back & ~dry] = C["marsh"]
    nc[chosen] = C["residential"]
    park = np.zeros(c.shape, bool)
    if park_share:                                                      # rules 8 and 9
        park = park_squares(H, chosen, park_share)
        chosen = chosen & ~park
        new[park] = 0.0
        new[chosen] = movers / chosen.sum()
        nc[park] = C["park"]
        gradient = GRADIENT if gradient == "rule" else gradient
        if gradient:                                                    # rule 11
            fl = height_floors(chosen, park, gradient)
            new[chosen] = movers / chosen.sum() * fl[chosen] / FLOORS_5
    # rule 7: jobs on ground given back (and on park squares) move to the nearest square of the new city
    Jn = J.copy()
    src = (back | park) & (J > 0) & (not barcelona)
    if src.any():
        cy, cx = np.nonzero(chosen)
        _, i = cKDTree(np.c_[cy, cx]).query(np.c_[np.nonzero(src)])
        Jn[src] = 0
        np.add.at(Jn, (cy[i], cx[i]), J[src])
    info = dict(movers=round(movers), stayers=round(float(pop[stay].sum())), n_cells=n_cells, dens_max=float(dens[0]),
                built_km2=round(float(built.sum()) * 0.01, 1), dry_built_km2=round(float(eligible.sum()) * 0.01, 1),
                below_dry_people=round(float(pop[~dry].sum())), finger_rounds=rounds,
                jobs_moved=round(float(J[src].sum())))
    if home is not None:
        info["home_short"] = {int(q): int(n) for q, n in short.items()}
    if park_share:
        info.update(park_squares=int(park.sum()), built_squares=int(chosen.sum()),
                    people_a_built_square=round(movers / chosen.sum(), 1),
                    jobs_moved_off_park=round(float(J[park].sum())),
                    residents_on_park_squares_today=round(float(pop[park].sum())))
        if gradient:
            f_, w_ = fl[chosen], new[chosen]
            pct = lambda v, w: {f"p{q}": round(float(v[np.argsort(v)][np.searchsorted(np.cumsum(w[np.argsort(v)]) / w.sum(), q / 100)]), 1)
                                for q in (10, 25, 50, 75, 90)}
            sh = lambda m: round(float(w_[m].sum() / w_.sum()), 3)
            info["heights"] = dict(
                gradient=list(gradient), low=round(float(f_.min()), 1), high=round(float(f_.max()), 1),
                by_square=pct(f_, np.ones_like(f_)), by_resident=pct(f_, w_),
                residents_in_squares_of=dict(three_floors_or_fewer=sh(f_ <= 3.05), four_or_fewer=sh(f_ <= 4.05),
                                             six_or_more=sh(f_ >= 6.0), eight_or_more=sh(f_ >= 8.0)),
                squares_of=dict(four_or_fewer=round(float((f_ <= 4.05).mean()), 3), six_or_more=round(float((f_ >= 6.0).mean()), 3),
                                eight_or_more=round(float((f_ >= 8.0).mean()), 3)),
                people_a_square=dict(low=round(float(w_.min())), high=round(float(w_.max()))))
    return new, nc, chosen, info, Jn


def steps(pop, H, lived, cap, food_xy=None, J=None):
    """The test in four steps for one population grid: today's service; every route frequent; shops following people
    (the shops at food_xy stay, new ones up to `cap` in all); both. Returns stats, near-bits and the new shops."""
    pts, any_xy, freq_xy = H["pts"], H["any_xy"], H["freq_xy"]
    food_xy = H["food_xy"] if food_xy is None else food_xy
    J = H["J"] if J is None else J
    cand = np.flatnonzero(lived.ravel())
    new_i = place_shops(pts[cand], pop.ravel()[cand], food_xy, max(0, cap - len(food_xy)))
    food2 = np.r_[food_xy, pts[cand[new_i]]] if len(new_i) else food_xy
    out = {}
    out["today_service"], n1 = life(pop, H["X"], H["Y"], any_xy, freq_xy, food_xy, J)
    out["every_route_frequent"], _ = life(pop, H["X"], H["Y"], any_xy, any_xy, food_xy, J)
    out["shops_follow"], n3 = life(pop, H["X"], H["Y"], any_xy, freq_xy, food2, J)
    out["both"], _ = life(pop, H["X"], H["Y"], any_xy, any_xy, food2, J)
    out["new_food_shops"] = int(len(new_i))
    bits = (n1["frequent_stop"] * 1 + n1["any_stop"] * 2 + n1["food_shop"] * 4 + n3["food_shop"] * 8).astype(np.uint8)
    return out, bits.reshape(pop.shape), cand[new_i]


def load_all():
    f, g, X, Y, pop, P, c, T = load("hr")
    fb, gb, Xb, Yb, popb, Pb, cb, Tb = load("bcn")
    stops = pd.DataFrame(T["stops"])
    H = dict(f=f, g=g, X=X, Y=Y, pop=pop, P=P, c=c, T=T, elev=elevation(f), J=jobs_grid(f),
             pts=np.c_[X.ravel(), Y.ravel()], any_xy=stops[stops.am > 0][["x", "y"]].values,
             freq_xy=stops[stops.am >= T["frequent"]][["x", "y"]].values, food_xy=P[P.kind == "food"][["x", "y"]].values)
    B = dict(pop=popb, c=cb, P=Pb, T=Tb, X=Xb, Y=Yb)
    return H, B


def food_after(H, nc, chosen):
    """Rule 7: today's food shops on ground given back (or on a park square) move to the nearest square of the new city."""
    xy = H["food_xy"]
    cx, cy = twin.cell_of(xy[:, 0], xy[:, 1])
    ok = (cx >= 0) & (cx < twin.NX) & (cy >= 0) & (cy < twin.NY)
    gone = np.zeros(len(xy), bool)
    gone[ok] = np.isin(nc[cy[ok], cx[ok]], [C["given back"], C["marsh"], C["park"]])
    if not gone.any():
        return xy, 0
    city = np.flatnonzero(chosen.ravel())
    _, i = cKDTree(H["pts"][city]).query(xy[gone])
    out = xy.copy()
    out[gone] = H["pts"][city[i]]
    return out, int(gone.sum())


def country_share(H, pop, city, wide_r=WIDE_R_CELLS):
    """Share of residents (outside bases) within half a mile of wide-enough country, with `city` as the city."""
    w = np.where(H["c"] == C["military"], 0, pop)
    return round(float(w[near_country(H, city, wide_r) <= HALF_MILE_M].sum() / w.sum()), 3)


def park_stats(new, chosen, park):
    """How the parks sit among the homes: how far a home is from one, how big they are."""
    d, (iy, ix) = distance_transform_edt(~park, return_indices=True)
    d = np.maximum(d * 100 - 50, 0)                                     # metres from a square's centre to the park's edge
    hw = new[chosen]
    o = np.argsort(d[chosen])
    med = float(d[chosen][o][np.searchsorted(np.cumsum(hw[o]), hw.sum() / 2)])
    lab, n = label(park, structure=np.ones((3, 3)))
    size = np.bincount(lab.ravel())[1:]                                 # hectares
    near = size[lab[iy[chosen], ix[chosen]] - 1].astype(float)
    o2 = np.argsort(near)
    return dict(homes_within_m={str(m): round(float(hw[d[chosen] <= m].sum() / hw.sum()), 3) for m in (50, 150, 250, 400)},
                median_m_to_a_park=round(med), parks=int(n), hectares_median=float(np.median(size)),
                hectares_largest=int(size.max()),
                nearest_park_ha_median_home=float(near[o2][np.searchsorted(np.cumsum(hw[o2]), hw.sum() / 2)]),
                share_of_park_in_parks_of_10ha_plus=round(float(size[size >= 10].sum() / size.sum()), 3))


def ground_a_resident(info, floors, park_share):
    """Square metres of the city each resident stands on, by what it is (rules 2, 8 and 10)."""
    city = info["n_cells"] * 1e4 / info["movers"]
    built = city * (1 - park_share)
    under = ROOM_M2 / USABLE / floors
    street = built * STREET_SHARE
    street_km = info["n_cells"] * (1 - park_share) * 1e4 * STREET_SHARE / STREET_M / 1000    # street area over its width
    return dict(city=round(city, 1), park=round(city * park_share, 1), street=round(street, 1),
                street_planted=[round(street * q, 1) for q in PLANTED],
                street_km=round(street_km), street_trees=round(street_km * STREET_TREES_KM),
                residents_a_street_tree=round(info["movers"] / (street_km * STREET_TREES_KM), 1),
                metres_of_street_a_tree=round(1000 / STREET_TREES_KM, 1),
                open_inside_blocks=round(built * BLOCK_SHARE - under, 1), under_buildings=round(under, 1),
                block_cover=round(under / (built * BLOCK_SHARE), 3))


def unsprawled(H, B, cap, k=FLOORS_K, park_share=0.0, gradient="rule", home="rule"):
    """The whole after-layout at k people a square (and, with park_share, rules 8-11): the grids, the map bits, and
    the stats the page shows for it."""
    c, pop = H["c"], H["pop"]
    lived_today = np.isin(c, [C["residential"], C["mixed"]])
    new, nc, chosen, info, Jn = transform(H, B, k=k, park_share=park_share, gradient=gradient, home=home)
    park = nc == C["park"]
    foot = chosen | park                                                 # the city's ground, parks included
    foodn, food_moved = food_after(H, nc, chosen)
    R = dict(**info, food_shops_moved=food_moved)
    R["lived_km2_after"] = round(info["n_cells"] * 0.01, 1)
    R["residents_already_in_new_city"] = round(float(pop[chosen].sum()) / info["movers"], 3)
    R["below_dry_people_after"] = round(float(new[np.nan_to_num(H["elev"], nan=-9) < DRY_M].sum()))  # stayers on bases
    R["new_city_km2_lived_today"] = round(float((chosen & lived_today).sum()) * 0.01, 1)
    R["new_city_km2_shops_today"] = round(float((chosen & (c == C["commercial"])).sum()) * 0.01, 1)
    R["country"] = dict(unsprawled=country_share(H, new, foot),
                        unsprawled_mile=country_share(H, new, foot, MILE_R_CELLS))
    R["unsprawled"], bits, shops = steps(new, H, chosen, cap, foodn, Jn)
    wide = country_wide(H, foot)                                         # the ten-minute walk to the country, for the map
    near = distance_transform_edt(~wide) * twin.CELL_KM * 1000 <= HALF_MILE_M
    bits = bits | (near * 32 + wide * 64).astype(np.uint8)
    shops_eat = A.grid_count(H["P"], ["food", "eat", "shop"])
    fx, fy = twin.cell_of(foodn[:, 0], foodn[:, 1])
    okf = (fx >= 0) & (fx < twin.NX) & (fy >= 0) & (fy < twin.NY)
    food_now = np.zeros(c.shape)
    np.add.at(food_now, (fy[okf], fx[okf]), 1)
    mixed = chosen & ((shops_eat >= 2) | (food_now >= 1))
    mixed.ravel()[shops] = True
    nc[mixed] = C["mixed"]
    R["given_back_km2"] = round(float(np.isin(nc, [C["given back"], C["marsh"]]).sum()) * 0.01, 1)
    R["classes_after"] = {n: dict(km2=round(float((nc == i).sum()) * 0.01, 1), people=round(float(new[nc == i].sum())))
                          for i, n in enumerate(CLASSES5 if park_share else CLASSES)}
    R["route_km_in_reach"] = route_km_in_reach(H["T"], new)
    if park_share:
        R["parks"] = park_stats(new, chosen, park)
        R["ground_a_resident_m2"] = ground_a_resident(info, FLOORS_5, park_share)
    floors = np.where(chosen, new / max(1e-9, info["movers"] / chosen.sum()) * (FLOORS_5 if park_share else k / FLOORS_K * 4), 0.0)
    return R, dict(new=new, nc=nc, chosen=chosen, Jn=Jn, foodn=foodn, bits=bits, floors=floors)


def main():
    H, B = load_all()
    c, pop = H["c"], H["pop"]
    rate_b = float((B["P"].kind == "food").sum() / B["pop"].sum())
    cap_today = int(round(rate_b * pop.sum()))
    lived_today = np.isin(c, [C["residential"], C["mixed"]])
    built_today = np.isin(c, [C["residential"], C["mixed"], C["commercial"]]) & (H["g"]["land"] >= 0.5)
    R4, L4 = unsprawled(H, B, cap_today)
    new, nc, chosen, Jn, foodn, bits_u = L4["new"], L4["nc"], L4["chosen"], L4["Jn"], L4["foodn"], L4["bits"]
    info = {k: R4[k] for k in ("movers", "stayers", "n_cells", "dens_max", "built_km2", "dry_built_km2",
                               "below_dry_people", "finger_rounds", "jobs_moved")}
    S = dict(dry_m=DRY_M, sigma_km=SIGMA_KM, floors_k=FLOORS_K, half_mile_m=HALF_MILE_M, wide_r_cells=WIDE_R_CELLS,
             **info, food_shops_moved=R4["food_shops_moved"], food_rate_bcn_per_1000=round(rate_b * 1000, 3),
             food_shops_today=int(len(H["food_xy"])), food_shop_cap=cap_today)
    S["lived_km2_today"] = round(float(lived_today.sum()) * 0.01, 1)
    S["lived_km2_after"] = R4["lived_km2_after"]
    S["share_below_dry_today"] = round(info["below_dry_people"] / float(pop.sum()), 3)
    for k in ("residents_already_in_new_city", "below_dry_people_after", "new_city_km2_lived_today",
              "new_city_km2_shops_today"):
        S[k] = R4[k]
    S["country"] = dict(today=country_share(H, pop, built_today), unsprawled=R4["country"]["unsprawled"],
                        today_mile=country_share(H, pop, built_today, MILE_R_CELLS),
                        unsprawled_mile=R4["country"]["unsprawled_mile"])
    S["today"], bits_t, shops_t = steps(pop, H, lived_today, cap_today)
    S["unsprawled"] = R4["unsprawled"]
    S["jobs_3km_jobs_left_in_place"] = life(new, H["X"], H["Y"], H["any_xy"], H["freq_xy"], foodn, H["J"])[0]["jobs_3km"]
    wide = country_wide(H, built_today)                                  # the ten-minute walk to the country, for the maps
    near = distance_transform_edt(~wide) * twin.CELL_KM * 1000 <= HALF_MILE_M
    bits_t = bits_t | (near * 32 + wide * 64).astype(np.uint8)
    S["given_back_km2"] = R4["given_back_km2"]
    S["classes_after"] = R4["classes_after"]
    S["route_km_in_reach"] = dict(today=route_km_in_reach(H["T"], pop), unsprawled=R4["route_km_in_reach"])
    R10, L10 = unsprawled(H, B, cap_today, FLOORS_K10)                   # ten floors, every other rule the same
    R10["floors_k"] = FLOORS_K10
    R10["squares_in_four_floor_city"] = round(float((L10["chosen"] & chosen).sum()) / L10["chosen"].sum(), 3)
    R10["four_floor_squares_kept"] = round(float((L10["chosen"] & chosen).sum()) / chosen.sum(), 3)
    S["ten_floors"] = R10
    print("ten floors", json.dumps({k: v for k, v in R10.items() if k != "classes_after"}), flush=True)
    R5, L5 = unsprawled(H, B, cap_today, FLOORS_K, PARK_SHARE)           # rules 8-11: five floors on average, a fifth park
    R5flat, _ = unsprawled(H, B, cap_today, FLOORS_K, PARK_SHARE, gradient=None)   # five floors on every built square
    R5["five_floors_everywhere"] = {k_: R5flat[k_] for k_ in ("unsprawled", "country", "route_km_in_reach", "parks")}
    R5.update(floors=FLOORS_5, park_share=PARK_SHARE, park_tile_km=PARK_TILE_KM, planted_street=list(PLANTED),
              ground_a_resident_m2_four_floors=ground_a_resident(info, 4, 0.0))
    print("five floors", json.dumps({k: v for k, v in R5.items() if k != "classes_after"}), flush=True)
    S["norfolk_land_km2"] = 138.0                       # Census 2020 block groups (AREALAND), Norfolk city
    Tb = B["T"]
    sb = pd.DataFrame(Tb["stops"])
    S["barcelona"], _ = life(B["pop"], B["X"], B["Y"], sb[sb.am > 0][["x", "y"]].values,
                             sb[sb.am >= Tb["frequent"]][["x", "y"]].values,
                             B["P"][B["P"].kind == "food"][["x", "y"]].values)

    # how much the answer leans on my choices
    S["sensitivity"] = {}
    _, _, ch4, _, _ = transform(H, B, wide_r=None)
    S["four_floors_squares_kept"] = round(float((ch4 & chosen).sum()) / ch4.sum(), 3)
    for name, kw in [("dry: Intermediate curve (1.69 m)", dict(dry_m=round(0.349 + 0.063 + 1.28, 2))),
                     ("dry: High curve (2.57 m)", dict(dry_m=round(0.349 + 0.063 + 2.16, 2))),
                     ("busiest within ~0.4 km", dict(sigma_km=0.4)), ("busiest within ~1.5 km", dict(sigma_km=1.5)),
                     ("ranked by residents only", dict(use_jobs=False)),
                     ("country a mile wide (Alexander's)", dict(wide_r=MILE_R_CELLS)),
                     ("four floors, no fingers", dict(wide_r=None)),
                     ("first version: Barcelona's spread, no fingers", dict(barcelona=True, wide_r=None))]:
        n2, nc2, ch2, i2, J2 = transform(H, B, **kw)
        f2, _ = food_after(H, nc2, ch2)
        st, _, _ = steps(n2, H, ch2, cap_today, f2, J2)
        r = {k: st[k]["both"] for k in ("today_service", "every_route_frequent", "shops_follow", "both")}
        r.update(jobs_3km=st["today_service"]["jobs_3km"], frequent_stop_today_service=st["today_service"]["frequent_stop"],
                 neighbours_400m=st["today_service"]["neighbours_400m"], lived_km2=round(i2["n_cells"] * 0.01, 1),
                 country=country_share(H, n2, ch2), already_there=round(float(pop[ch2].sum()) / i2["movers"], 3),
                 kept_of_four_floors=round(float((ch2 & ch4).sum()) / ch4.sum(), 3))
        S["sensitivity"][name] = r
        print(name, r, flush=True)

    print(json.dumps({k: v for k, v in S.items() if k != "classes_after"}, indent=1))
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, "unsprawl.json"), "w") as fh:
        json.dump(S, fh, indent=1)
    low = (np.nan_to_num(H["elev"], nan=-9) < DRY_M) & (H["g"]["land"] >= 0.5)
    T = H["T"]
    routes = [dict(m=r["mode"], n=r["name"], am=r["am"],
                   l=[[v for p in line for v in (round(p[0], 2), round(p[1], 2))] for line in r["lines"]])
              for r in T["routes"]]
    stops = [[round(q["x"], 2), round(q["y"], 2), q["am"], "brmtf".index(q["mode"][0])] for q in T["stops"]]
    f = H["f"]
    page = dict(w_km=twin.W_KM, h_km=twin.H_KM, nx=twin.NX, ny=twin.NY, cell_km=twin.CELL_KM, classes=CLASSES,
                name=f["name"], pop_scale=4, frequent=T["frequent"], dry_m=DRY_M,
                today=dict(classes=A.pack(c, np.uint8), pop=A.pack(np.round(pop * 4).clip(0, 65535), np.uint16),
                           bits=A.pack(bits_t | (low * 16).astype(np.uint8), np.uint8)),
                after=dict(classes=A.pack(nc, np.uint8), pop=A.pack(np.round(new * 4).clip(0, 65535), np.uint16),
                           bits=A.pack(bits_u | (low * 16).astype(np.uint8), np.uint8)),
                ten=dict(classes=A.pack(L10["nc"], np.uint8),
                         pop=A.pack(np.round(L10["new"] * 4).clip(0, 65535), np.uint16),
                         bits=A.pack(L10["bits"] | (low * 16).astype(np.uint8), np.uint8)),
                routes=routes, stops=stops, places=A.places("hr"), stats=S)
    os.makedirs(os.path.dirname(PAGE), exist_ok=True)
    with open(PAGE, "w") as fh:
        json.dump(page, fh, separators=(",", ":"))
    print(f"page data {os.path.getsize(PAGE) / 1e3:.0f} kB")
    five = dict(w_km=twin.W_KM, h_km=twin.H_KM, nx=twin.NX, ny=twin.NY, cell_km=twin.CELL_KM, classes=CLASSES5,
                name=f["name"], pop_scale=4, dry_m=DRY_M,
                five=dict(classes=A.pack(L5["nc"], np.uint8),
                          pop=A.pack(np.round(L5["new"] * 4).clip(0, 65535), np.uint16),
                          jobs=A.pack(np.round(L5["Jn"]), np.uint32),
                          floors=A.pack(np.round(L5["floors"] * 10).clip(0, 255), np.uint8),   # tenths of a floor
                          bits=A.pack(L5["bits"] | (low * 16).astype(np.uint8), np.uint8)),
                stats=R5)
    with open(os.path.join(OUT, "unsprawl_five.json"), "w") as fh:      # off the page until the pages are rewritten for it
        json.dump(five, fh, separators=(",", ":"))
    return dict(S=S, H=H, new=new, nc=nc, chosen=chosen, bits_t=bits_t, bits_u=bits_u)


if __name__ == "__main__":
    main()
