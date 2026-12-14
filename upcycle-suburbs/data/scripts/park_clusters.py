"""Five floors, a fifth of the city park: does it matter how the parks are grouped?

Jason (12-11): "we get 20% parkland if we bump up to 5 floors. SOLD." and "Parks should be clustered, honestly, so
should buildings."

The four-floor layout's lived squares stay the city's footprint. A fifth of them become park and the people on them
move onto the rest (285 a square becomes 356: five floors). Which fifth is the question. Rules tried:
  one in five  every fifth square, evenly (a knight's-move pattern): a one-hectare park beside every home.
  lattice S    the squares nearest the centres of an S-metre lattice: parks as round clusters, one every S metres.
               S = 500 is a small park every few blocks; S = 2000 is a few large parks.
  low ground   the squares that lie lowest against the ground around them (elevation less its mean within about
               500 m, lightly smoothed): the old creek beds and swales, which run in lines.
  low ground, by neighbourhood   the same, but each kilometre square of the city gives up its own lowest fifth, so
               every neighbourhood has its park and the park still follows the ground.
For each: the people within a 15-minute walk and the kinds of place it keeps (density_viability.py's thresholds), how
far a home is from a park, how big the parks are, and how many homes front one.
First order: jobs, shops and the bus network are left where the four-floor layout put them.

    python3 data/scripts/park_clusters.py        # after unsprawl.py and density_viability.py; writes data/output/park_clusters.json
"""
import json, os, sys
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, label

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import twin
import unsprawl
from unsprawl_spectra import unpack, walkshed, wpct

DATA = os.path.join(HERE, "..")
PARK_SHARE = 0.2
U = json.load(open(os.path.join(DATA, "..", "unsprawl-hr", "unsprawl.json")))
V = json.load(open(os.path.join(DATA, "output", "density_viability.json")))
shape = (U["ny"], U["nx"])
pop = unpack(U["after"]["pop"], np.uint16, shape).astype(float) / U["pop_scale"]
cls = unpack(U["after"]["classes"], np.uint8, shape)
CL = {n: i for i, n in enumerate(U["classes"])}
lived = np.isin(cls, [CL["residential"], CL["mixed"]]) & (pop > 0)
thr = np.array(sorted(k["threshold_walk_people"] for k in V["kinds"] if k["threshold_walk_people"]))
n, movers = int(lived.sum()), float(pop[lived].sum())
n_park = int(round(PARK_SHARE * n))
yy, xx = np.mgrid[0:shape[0], 0:shape[1]]


def measure(park):
    p = pop.copy()
    if park.any():
        p[park] = 0
        p[lived & ~park] = movers / (n - n_park)
    W = walkshed(p); m = p > 0
    w, pw = W[m], p[m]
    cnt = np.searchsorted(thr, w, side="right").astype(float)
    R = dict(people_a_built_square=round(float(p[lived & ~park].max()), 1), walk_people=wpct(w, pw), kinds=wpct(cnt, pw))
    if park.any():
        d, (iy, ix) = distance_transform_edt(~park, return_indices=True)
        d = np.maximum(d * 100 - 50, 0)                                   # metres from a square's centre to the park's edge
        home = lived & ~park; hw = p[home]
        R["homes_within_m"] = {str(c): round(float(hw[d[home] <= c].sum() / hw.sum()), 3) for c in (50, 150, 250, 400)}
        R["median_m_to_a_park"] = wpct(d[home], hw)["p50"]
        lab, k = label(park, structure=np.ones((3, 3)))
        size = np.bincount(lab.ravel())[1:]                               # hectares
        near = size[lab[iy[home], ix[home]] - 1]
        R["parks"] = dict(count=int(k), hectares=dict(median=float(np.median(size)), largest=int(size.max())),
                          nearest_park_ha_median_home=wpct(near.astype(float), hw)["p50"],
                          share_of_park_in_parks_of_10ha_plus=round(float(size[size >= 10].sum() / size.sum()), 3))
    return R


def lattice(S):
    c = S / 100
    return ((xx + 0.5) % c - c / 2) ** 2 + ((yy + 0.5) % c - c / 2) ** 2


def low_ground():
    e = unsprawl.elevation(twin.FRAMES["hr"])
    e = np.where(np.isnan(e), np.nanmin(e), e)
    return gaussian_filter(e - gaussian_filter(e, 5), 1.2)                # lowest against the ground within about 500 m


def by_neighbourhood(score, km=1.0):
    """Rank each lived square's score within its own tile (km on a side), 0 lowest to 1 highest."""
    c = int(km * 10); tile = (yy // c) * 10000 + xx // c
    r = np.full(shape, np.inf)
    for t in np.unique(tile[lived]):
        m = lived & (tile == t); v = score[m]
        r[m] = (np.argsort(np.argsort(v, kind="stable"), kind="stable") + 0.5) / len(v)
    return r


def pick(score):
    s = np.where(lived, score, np.inf).ravel()
    park = np.zeros(shape, bool)
    park.ravel()[np.argsort(s, kind="stable")[:n_park]] = True
    return park


out = dict(lived_squares=n, park_squares=n_park, movers=round(movers), rules={})
out["rules"]["four floors, no park (the layout as it is)"] = measure(np.zeros(shape, bool))
PARKS = {"one in five": pick(((xx + 2 * yy) % 5).astype(float))}
for S in (500, 1000, 2000):
    PARKS[f"lattice {S} m"] = pick(lattice(S))
LOW = low_ground()
PARKS["low ground"] = pick(LOW)
PARKS["low ground, by neighbourhood"] = pick(by_neighbourhood(LOW))
for name, park in PARKS.items():
    out["rules"][name] = measure(park)
json.dump(out, open(os.path.join(DATA, "output", "park_clusters.json"), "w"), indent=1)
if "--grids" in sys.argv:                                                # the park squares of each rule, for a drawing
    np.savez_compressed(os.path.join(DATA, "output", "park_clusters_grids.npz"), lived=lived, cls=cls, **{k.replace(" ", "_").replace(",", ""): v for k, v in PARKS.items()})
print("lived squares", n, "park", n_park, "movers", round(movers))
print(f"{'rule':44}{'a square':>9}{'walk p10 / p50':>18}{'kinds p10/p25/p50':>20}{'within 50/150/250 m':>22}{'median m':>9}{'parks':>7}{'median ha':>10}{'nearest ha':>11}")
for name, R in out["rules"].items():
    wp, k = R["walk_people"], R["kinds"]
    line = f"{name:44}{R['people_a_built_square']:9.0f}{wp['p10']:9,.0f}{wp['p50']:9,.0f}{k['p10']:8.0f}{k['p25']:6.0f}{k['p50']:6.0f}"
    if "parks" in R:
        h = R["homes_within_m"]
        line += f"{h['50']:10.0%}{h['150']:6.0%}{h['250']:6.0%}{R['median_m_to_a_park']:9.0f}{R['parks']['count']:7d}{R['parks']['hectares']['median']:10.0f}{R['parks']['nearest_park_ha_median_home']:11.0f}"
    print(line)
