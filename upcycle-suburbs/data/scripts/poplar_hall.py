"""One neighborhood's week: the numbers behind the front door's story (Poplar Hall, Norfolk).
  week      every need's minutes on foot or by today's buses, square by square (output/reach_u/today.json: 400 m squares)
  boxes     what it would take: a park within ten minutes' walk of every home, then a bus every ten minutes on today's routes
            (output/reach_u/inplace_today.json). Playing in the street isn't one of the boxes. It's what they're for
  parks     the same count with Norfolk's own list of parks added, because OpenStreetMap misses some
  walk      people within a 15-minute walk of the typical home, today and with the strip malls and shopping centers filled
            (upcycle_in_place's "centres" level), against what a supermarket needs (density_viability.json)
  renters   American Community Survey 2019-23 (B25003), two block groups; margins are wide (430 +/- 107 of 703, 294 +/- 134 of 799)
  streets   posted limits by length of street, from the city's street layer
  children  5 to 14 within a five-minute walk along the streets, as bikeweek/children.py counts them
The city's list: curl -A research-fetch/0.1 "https://data.norfolk.gov/resource/46ui-daq6.json?$limit=5000" -o raw/norfolk_parks_amenities.json
python3 scripts/poplar_hall.py   # from data/; writes output/poplar_hall.json"""
import collections, csv, json, math, os, pickle, sys
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
from shapely.geometry import Point, shape
from shapely.ops import transform
from shapely.prepared import prep
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."); os.chdir(D); sys.path.insert(0, "scripts")
import twin, upcycle_in_place as I

RULE = {"grocery": 20, "pharmacy": 20, "clinic": 45, "library": 30, "worship": 30, "travel": 60, "park": 10}
JOBS = 25000
LEAGUE = "Poplar Hall"
leagues = {f["properties"]["LEAGUE"]: shape(f["geometry"]) for f in json.load(open("raw/civic_leagues.geojson"))["features"]}
inside = prep(leagues[LEAGUE])
frame = json.load(open("output/reach_u/today.json"))["bg"]
norfolk = json.load(open("output/reach_norfolk.json"))["bg"]
here = [b for b in frame if inside.contains(Point(b["lon"], b["lat"]))]


def short(b, park=None):
    m = {**b, "park": b["park"] if park is None else park}
    return [k for k, v in RULE.items() if m[k] > v] + (["work"] if b["j45"] < JOBS else [])


def on_foot(b, la, lo):
    return math.hypot((b["lat"] - la) * 111195, (b["lon"] - lo) * 111195 * math.cos(math.radians(la))) * 1.3 / 1.34 / 60


def count(bg, sites=()):
    t = sum(b["pop"] for b in bg); n = collections.Counter(); only = collections.Counter(); park = 0
    for b in bg:
        f = short(b, min([b["park"]] + [on_foot(b, *s) for s in sites])); n[min(len(f), 3)] += b["pop"]
        if len(f) == 1: only[f[0]] += b["pop"]
        if "park" in f: park += b["pop"]
    return dict(people=round(t), all_eight=round(100 * n[0] / t, 1), one_short=round(100 * n[1] / t, 1), three_or_more_short=round(100 * n[3] / t, 1), short_of_a_park=round(100 * park / t, 1),
                one_short_of={k: round(100 * v / t, 1) for k, v in only.most_common()})


# the city's own list: points inside the city only (a few of its geocodes land in other states)
sites = []
for r in json.load(open("raw/norfolk_parks_amenities.json")):
    lo, la = (r.get("location_geocoded_") or {}).get("coordinates", (0, 0))
    if -76.36 < lo < -76.15 and 36.80 < la < 36.98: sites.append((la, lo))

out = {"league": LEAGUE, "week": count(here), "with_the_citys_parks": count(here, sites), "city_park_sites_used": len(sites),
       "norfolk": count(norfolk), "norfolk_with_the_citys_parks": count(norfolk, sites),
       "frame": count(frame), "frame_with_norfolks_parks": count(frame, sites)}


def boxes(bg, park):
    """Percent of the people here now who'd have the whole week, and what everyone else is short of."""
    now = {b["id"]: b for b in bg}; t = sum(b["pop"] for b in here); ok = 0; lack = collections.Counter()
    for h in here:
        f = [k for k in short(now[h["id"]]) if not (park and k == "park")]; ok += h["pop"] * (not f)
        for k in f: lack[k] += h["pop"]
    return dict(all_eight=round(100 * ok / t, 1), short_of={k: round(100 * v / t, 1) for k, v in lack.most_common()})


ten = json.load(open("output/reach_u/inplace_today.json"))["bg"]
out["boxes"] = {"today": boxes(frame, False), "a_park_near_every_home": boxes(frame, True), "and_a_bus_every_ten_minutes": boxes(ten, True), "the_buses_without_the_park": boxes(ten, False)}
# one new park could do it: the spot that puts the most people within ten minutes, counting the park that's there
spots = [(sum(b["pop"] for b in here if min(b["park"], on_foot(b, la, lo)) <= 10), la, lo) for la in np.arange(36.843, 36.857, .0005) for lo in np.arange(-76.224, -76.208, .0005)]
best = max(spots); out["one_new_park"] = {"people_within_ten_minutes_percent": round(100 * best[0] / sum(b["pop"] for b in here), 1), "lat": round(float(best[1]), 4), "lon": round(float(best[2]), 4),
                                         "spots_that_do_as_well": sum(s[0] >= best[0] - 1 for s in spots)}
out["squares_short_only_of_a_park"] = [{k: b[k] for k in ("lat", "lon", "pop", *RULE, "j45")} for b in here if short(b) == ["park"]]
out["the_house"] = max((b for b in here if short(b) == ["park"]), key=lambda b: b["park"] if b["pop"] > 300 else 0)

# neighbors within a 15-minute walk
G = I.grid(); M = I.masks(G); T = I.thresholds(); pop = np.nan_to_num(G["pop"]).astype(float)
lon, lat = (np.asarray(a) for a in twin.to_lonlat(G["f"], G["X"], G["Y"]))


def squares(name):
    p = prep(leagues[name]); x0, y0, x1, y1 = leagues[name].bounds; m = np.zeros(pop.shape, bool)
    for i, j in np.argwhere((lon > x0) & (lon < x1) & (lat > y0) & (lat < y1)): m[i, j] = p.contains(Point(lon[i, j], lat[i, j]))
    return m


def median(v, w):
    o = np.argsort(v); c = np.cumsum(w[o]); return round(float(v[o][np.searchsorted(c, c[-1] / 2)]))


L = I.layouts(G); L = L if isinstance(L, dict) else next(a for a in L if isinstance(a, dict))
MALL = (lon > -76.2085) & (lon < -76.2034) & (lat > 36.8495) & (lat < 36.8547)  # inside the ring road; the level leaves nearly all of it empty
both = L["centres"].copy(); both[MALL] = np.maximum(both[MALL], I.U.FLOORS_K)
W = {"mall": I.walkshed(both), "today": I.walkshed(pop), "centres": I.walkshed(L["centres"])}; ph = squares(LEAGUE) & (pop > 0); gh = squares("Ghent Neighborhood League") & (pop > 0); live = ~M["mil"] & (pop > 0)
out["walk"] = {"a_supermarket_needs": round(T["grocery"]), "typical_home_today": median(W["today"][ph], pop[ph]), "with_strip_malls_and_centers_filled": median(W["centres"][ph], pop[ph]),
               "and_the_mall_itself_filled": median(W["mall"][ph], pop[ph]), "squares_of_the_mall_the_level_fills": [int((MALL & (L["centres"] - pop > 1)).sum()), int(MALL.sum())],
               "ghent_today": median(W["today"][gh], pop[gh]), "typical_home_in_the_region": median(W["today"][live], pop[live]),
               "percent_of_poplar_hall_with_enough": {k: round(100 * pop[ph & (W[k] >= T["grocery"])].sum() / pop[ph].sum(), 1) for k in ("today", "centres", "mall")},
               "share_of_the_region_with_enough_for_a_supermarket": round(100 * pop[live & (W["today"] >= T["grocery"])].sum() / pop[live].sum(), 1)}

# children within five minutes along the streets
S = pickle.load(open("raw/bikeweek/s35.pkl", "rb")); xy = S["xy"]; n = len(xy); E = S["E"]
i, j, w = np.array([e[0] for e in E]), np.array([e[1] for e in E]), np.array([e[2] for e in E]) + .1
A = coo_matrix((np.r_[w, w], (np.r_[i, j], np.r_[j, i])), shape=(n, n)); o = np.lexsort((A.data, A.col, A.row)); r, c, d = A.row[o], A.col[o], A.data[o]
k = np.r_[True, (r[1:] != r[:-1]) | (c[1:] != c[:-1])]; A = coo_matrix((d[k], (r[k], c[k])), shape=(n, n)).tocsr()
la, lo, p = lat[live], lon[live], pop[live]; un = np.unique(np.r_[i, j]); node = un[cKDTree(xy[un]).query(np.c_[lo * S["KX"], la * S["KY"]])[1]]
mass = np.bincount(node, weights=p, minlength=n); mine = ph[live]; at = np.unique(node[mine])
near = np.isfinite(dijkstra(A, indices=at, limit=5 * 60 * 1.34)) @ mass; wt = np.bincount(node[mine], weights=p[mine], minlength=n)[at]
out["children_5_to_14_within_five_minutes"] = round(median(near, wt) * .1237)

# who rents: the census block groups that cover the neighborhood, each weighted by the share of it that falls inside
T3 = {r["GEO_ID"][-12:]: r for r in csv.DictReader(open("raw/acs_b25003_bg.csv")) if r["GEO_ID"].startswith("15")}; hh = rent = 0
for f in json.load(open("raw/census_block_groups.geojson"))["features"]:
    g = shape(f["geometry"]); a = g.intersection(leagues[LEAGUE]).area / g.area; r = T3.get(f["properties"]["GEOID"])
    if r and a > .02: hh += a * float(r["B25003_E001"]); rent += a * float(r["B25003_E003"])
out["households_that_rent"] = {"percent": round(100 * rent / hh), "households": round(hh)}

# posted speeds, by length of street inside the neighborhood (the city's street layer)
flat = lambda g: transform(lambda x, y: (x * 111195 * math.cos(math.radians(36.85)), y * 111195), g); by = collections.Counter()
for f in json.load(open("raw/streets.geojson"))["features"]:
    if f["geometry"]: by[f["properties"].get("SPEEDLIMIT") or 0] += flat(shape(f["geometry"]).intersection(leagues[LEAGUE])).length
out["street_length_by_posted_speed_percent"] = {str(k): round(100 * v / sum(by.values()), 1) for k, v in sorted(by.items()) if v}
json.dump(out, open("output/poplar_hall.json", "w"), indent=1)
print(json.dumps({k: v for k, v in out.items() if k != "squares_short_only_of_a_park"}, indent=1))
