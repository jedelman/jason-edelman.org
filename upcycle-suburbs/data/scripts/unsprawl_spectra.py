"""What moves, and what changes with density: the practical consequences of unsprawling Hampton Roads.

Jason (12-10): "what would the practical consequences of this transition be? What would move? Schools obviously,
but what else? Let's look at different spectra of distributions that are population density driven and see what
else changes."

Four measures, each on the same 100 m grid as the model (unsprawl.json) and the Barcelona twin (grid_bcn.npz):

  1. Density spectrum. People within a 15-minute walk of each resident (a 928 m disc: 1.34 m/s for 15 minutes,
     over a 1.3 detour), people-weighted, for today, Unsprawled, ten floors and Barcelona.
  2. What stands on ground given back. Each OpenStreetMap place (the twin fetch plus fetch_services.py) and each
     LODES job, by kind, on squares the model turns to orchard or marsh.
  3. Threshold spectrum. For each kind of place, people per place in Hampton Roads and in Barcelona, against the
     people within a 15-minute walk of the median resident. A kind is within a walk of the median resident once
     the walk holds more people than one place needs. This assumes places follow people, which they roughly do
     when the people stay put long enough.
  4. Area against people. Services that drive past every door scale with lived-in ground, not with people: the
     model's lived-in squares, the fire stations that stand on ground given back, and fire coverage.

    python3 -I data/scripts/unsprawl_spectra.py      # writes data/output/spectra.json and prints a summary

OpenStreetMap is far more complete in Barcelona than in Hampton Roads (Norfolk's map held 16 of the 27 drugstores
the Census counts), so Barcelona's rates are a reference for a walkable mix, not a forecast.
"""
import base64, collections, csv, glob, gzip, json, os, sys
import numpy as np
from scipy.signal import fftconvolve
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import twin

DATA = os.path.join(HERE, "..")
SITE = os.path.join(DATA, "..", "unsprawl-hr")
OUT = os.path.join(DATA, "output", "spectra.json")

WALK_M = 1.34 * 900 / 1.3            # 928 m straight line
FIRE_M = 1.5 * 1609.344 / 1.3        # ISO's 1.5 road miles to an engine company, straight line
GIVEN = (7, 8)                       # 'given back', 'marsh'

SECTORS = ["Agriculture", "Mining", "Utilities", "Construction", "Manufacturing", "Wholesale", "Retail",
           "Transport and warehousing", "Information", "Finance and insurance", "Real estate",
           "Professional services", "Management", "Administrative and waste", "Education", "Health care",
           "Arts and recreation", "Food and lodging", "Other services", "Public administration"]

KINDS = [  # (label, group, test on tags)
    ("Supermarket", "daily", lambda t: t.get("shop") == "supermarket"),
    ("Convenience store", "daily", lambda t: t.get("shop") == "convenience"),
    ("Bakery", "daily", lambda t: t.get("shop") == "bakery"),
    ("Pharmacy", "daily", lambda t: t.get("amenity") == "pharmacy" or t.get("shop") == "chemist"),
    ("Cafe", "daily", lambda t: t.get("amenity") == "cafe"),
    ("Restaurant", "daily", lambda t: t.get("amenity") == "restaurant"),
    ("Fast food", "daily", lambda t: t.get("amenity") == "fast_food"),
    ("Bar or pub", "daily", lambda t: t.get("amenity") in ("bar", "pub")),
    ("Hairdresser", "daily", lambda t: t.get("shop") == "hairdresser"),
    ("Bank", "daily", lambda t: t.get("amenity") == "bank"),
    ("Post office", "daily", lambda t: t.get("amenity") == "post_office"),
    ("Clothes shop", "daily", lambda t: t.get("shop") == "clothes"),
    ("School", "civic", lambda t: t.get("amenity") == "school"),
    ("Child care", "civic", lambda t: t.get("amenity") in ("kindergarten", "childcare")),
    ("Place of worship", "civic", lambda t: t.get("amenity") == "place_of_worship"),
    ("Library", "civic", lambda t: t.get("amenity") == "library"),
    ("Community centre", "civic", lambda t: t.get("amenity") == "community_centre"),
    ("Doctor or clinic", "civic", lambda t: t.get("amenity") in ("doctors", "clinic")),
    ("Dentist", "civic", lambda t: t.get("amenity") == "dentist"),
    ("Hospital", "civic", lambda t: t.get("amenity") == "hospital"),
    ("Fire station", "civic", lambda t: t.get("amenity") == "fire_station"),
    ("Police", "civic", lambda t: t.get("amenity") == "police"),
    ("Filling station", "car", lambda t: t.get("amenity") == "fuel"),
    ("Car wash", "car", lambda t: t.get("amenity") == "car_wash"),
    ("Car repair", "car", lambda t: t.get("shop") == "car_repair"),
    ("Car dealer", "car", lambda t: t.get("shop") == "car"),
    ("Car parts or tyres", "car", lambda t: t.get("shop") in ("car_parts", "tyres")),
    ("Parking lot", "car", lambda t: t.get("amenity") == "parking"),
    ("Self storage", "big", lambda t: t.get("shop") == "storage_rental"),
    ("Hardware or DIY", "big", lambda t: t.get("shop") in ("doityourself", "hardware")),
    ("Furniture", "big", lambda t: t.get("shop") == "furniture"),
    ("Department store", "big", lambda t: t.get("shop") in ("department_store", "mall")),
]


def unpack(s, dtype, shape):
    return np.frombuffer(gzip.decompress(base64.b64decode(s)), dtype=dtype).reshape(shape)


def disc(r_m):
    r = int(np.ceil(r_m / 100))
    yy, xx = np.mgrid[-r:r + 1, -r:r + 1]
    return ((xx * 100) ** 2 + (yy * 100) ** 2 <= r_m ** 2).astype(float)


def walkshed(pop):
    return fftconvolve(pop, disc(WALK_M), mode="same")


def wpct(v, w, qs=(10, 25, 50, 75, 90)):
    o = np.argsort(v); v, w = v[o], w[o]; c = np.cumsum(w) / w.sum()
    return {f"p{q}": float(v[np.searchsorted(c, q / 100)]) for q in qs}


def centres(shape):
    ny, nx = shape
    x = (np.arange(nx) + 0.5) * twin.CELL_KM - twin.W_KM / 2
    y = twin.H_KM / 2 - (np.arange(ny) + 0.5) * twin.CELL_KM
    X, Y = np.meshgrid(x, y)
    return X * 1000, Y * 1000


def places(key):
    """Every OSM place in a frame, deduplicated, as (tags, x_m, y_m), inside the frame."""
    f = twin.FRAMES[key]; seen = set(); out = []
    for p in sorted(glob.glob(os.path.join(DATA, "raw", "twin", "osm", f"poi_{key}_*.json"))) + \
             [os.path.join(DATA, "raw", "twin", "osm", f"svc_{key}.json")]:
        for e in json.load(open(p))["elements"]:
            k = (e["type"], e["id"])
            if k in seen:
                continue
            seen.add(k)
            lat = e.get("lat", e.get("center", {}).get("lat")); lon = e.get("lon", e.get("center", {}).get("lon"))
            if lat is None:
                continue
            x, y = twin.to_km(f, lon, lat)
            if abs(x) < twin.W_KM / 2 and abs(y) < twin.H_KM / 2:
                out.append((e.get("tags", {}), x * 1000, y * 1000))
    return out


def count_near(px, py, cx, cy, r):
    if len(px) == 0:
        return np.zeros(len(cx))
    t = cKDTree(np.c_[px, py])
    return np.array([len(a) for a in t.query_ball_point(np.c_[cx, cy], r)], dtype=float)


def greedy_cover(pop, X, Y, r, target):
    """Fewest stations (greedy, on a 300 m lattice of lived-in squares) to put `target` of people within r."""
    m = pop > 0; cx, cy, w = X[m], Y[m], pop[m]
    cand = (np.arange(pop.shape[0])[:, None] % 3 == 1) & (np.arange(pop.shape[1])[None, :] % 3 == 1) & m
    sx, sy = X[cand], Y[cand]
    sets = cKDTree(np.c_[cx, cy]).query_ball_point(np.c_[sx, sy], r)
    covered = np.zeros(len(w), bool); need = target * w.sum(); got = 0.0; n = 0
    gain = np.array([w[s].sum() for s in sets])
    import heapq
    heap = [(-g, i) for i, g in enumerate(gain)]; heapq.heapify(heap)
    while got < need and heap:
        g, i = heapq.heappop(heap)
        s = np.array(sets[i], dtype=int); s = s[~covered[s]] if len(s) else s
        real = w[s].sum()
        if heap and real < -heap[0][0] - 1e-9:
            heapq.heappush(heap, (-real, i)); continue
        covered[s] = True; got += real; n += 1
    return n


def main():
    U = json.load(open(os.path.join(SITE, "unsprawl.json")))
    shape = (U["ny"], U["nx"]); s = U["pop_scale"]
    grids = {k: dict(cls=unpack(U[k]["classes"], np.uint8, shape),
                     pop=unpack(U[k]["pop"], np.uint16, shape).astype(float) / s) for k in ("today", "after", "ten")}
    bcn = np.load(os.path.join(DATA, "raw", "twin", "grid_bcn.npz"))["pop"]
    X, Y = centres(shape)
    after = grids["after"]["cls"]
    i_of = lambda x, y: (np.clip(((x / 1000 + twin.W_KM / 2) / twin.CELL_KM).astype(int), 0, shape[1] - 1),
                         np.clip(((twin.H_KM / 2 - y / 1000) / twin.CELL_KM).astype(int), 0, shape[0] - 1))
    R = {}

    # 1. density spectrum: people within a 15-minute walk, people-weighted
    pops = {"today": grids["today"]["pop"], "unsprawled": grids["after"]["pop"], "ten": grids["ten"]["pop"],
            "barcelona": bcn}
    W = {k: walkshed(p) for k, p in pops.items()}
    R["walkshed_people"] = {k: {**wpct(W[k][p > 0], p[p > 0]), "people": float(p.sum())} for k, p in pops.items()}
    R["lived_in_km2"] = {k: float((p >= 1).sum() * 0.01) for k, p in pops.items()}
    R["people_per_lived_in_km2"] = {k: pops[k].sum() / R["lived_in_km2"][k] for k in pops}
    gmask = np.isin(after, GIVEN)
    R["today_on_given_back"] = dict(people=float(pops["today"][gmask].sum() / pops["today"].sum()),
                                    lived_in_km2=float(((pops["today"] >= 1) & gmask).sum() * 0.01))

    # 2 and 3. places by kind: counts, rates, share on ground given back, and how many within a walk
    P = {k: places(k) for k in ("hr", "bcn")}
    hr_people, bcn_people = pops["today"].sum(), bcn.sum()
    med = {k: R["walkshed_people"][k]["p50"] for k in pops}
    mask_t = pops["today"] > 0; mask_b = bcn > 0
    kinds = []
    for label, group, test in KINDS:
        hp = [(x, y) for t, x, y in P["hr"] if test(t)]; bp = [(x, y) for t, x, y in P["bcn"] if test(t)]
        hx = np.array([a for a, _ in hp]); hy = np.array([b for _, b in hp])
        bx = np.array([a for a, _ in bp]); by = np.array([b for _, b in bp])
        on_given = 0
        if len(hp):
            ci, cj = i_of(hx, hy); on_given = int(np.isin(after[cj, ci], GIVEN).sum())
        near_t = count_near(hx, hy, X[mask_t], Y[mask_t], WALK_M)
        near_b = count_near(bx, by, X[mask_b], Y[mask_b], WALK_M)
        r_hr = len(hp) / hr_people; r_b = len(bp) / bcn_people
        kinds.append(dict(
            kind=label, group=group, hr=len(hp), bcn=len(bp),
            hr_per_100k=r_hr * 1e5, bcn_per_100k=r_b * 1e5,
            people_per_place_hr=(1 / r_hr if r_hr else None), people_per_place_bcn=(1 / r_b if r_b else None),
            on_given_back=on_given, on_given_back_share=(on_given / len(hp) if hp else None),
            within_walk_today_median=wpct(near_t, pops["today"][mask_t])["p50"],
            within_walk_today_any=float((pops["today"][mask_t] * (near_t > 0)).sum() / hr_people),
            within_walk_bcn_median=wpct(near_b, bcn[mask_b])["p50"],
            within_walk_bcn_any=float((bcn[mask_b] * (near_b > 0)).sum() / bcn_people),
            expected_unsprawled_hr_rate=r_hr * med["unsprawled"], expected_ten_hr_rate=r_hr * med["ten"],
            expected_unsprawled_bcn_rate=r_b * med["unsprawled"]))
    R["kinds"] = kinds
    R["median_walkshed"] = med

    # 2b. jobs by sector on ground given back (LODES 2024 workplaces, all jobs; uniformed military are not in LODES)
    loc = {}
    for r in csv.DictReader(open(os.path.join(DATA, "raw", "lodes_blocks.csv"))):
        loc[r["block"]] = (float(r["lat"]), float(r["lon"]))
    f = twin.FRAMES["hr"]; tot = np.zeros(20); gb = np.zeros(20)
    for r in csv.DictReader(gzip.open(os.path.join(DATA, "raw", "lodes24", "va_wac_S000_JT00_2024.csv.gz"), "rt")):
        ll = loc.get(r["w_geocode"])
        if not ll:
            continue
        x, y = twin.to_km(f, ll[1], ll[0])
        if not (abs(x) < twin.W_KM / 2 and abs(y) < twin.H_KM / 2):
            continue
        v = np.array([float(r[f"CNS{n:02d}"]) for n in range(1, 21)])
        ci, cj = i_of(np.array([x * 1000]), np.array([y * 1000]))
        tot += v
        if after[cj[0], ci[0]] in GIVEN:
            gb += v
    R["jobs_by_sector"] = [dict(sector=SECTORS[n], jobs=float(tot[n]), on_given_back=float(gb[n]),
                                share=float(gb[n] / tot[n]) if tot[n] else None) for n in range(20)]
    R["jobs_total"] = dict(jobs=float(tot.sum()), on_given_back=float(gb.sum()))

    # 4. area against people: fire stations stay where they stand; how many residents are within reach
    fx = np.array([x for t, x, y in P["hr"] if t.get("amenity") == "fire_station"])
    fy = np.array([y for t, x, y in P["hr"] if t.get("amenity") == "fire_station"])
    ci, cj = i_of(fx, fy); keep = ~np.isin(after[cj, ci], GIVEN)
    fire = {}
    for k in ("today", "unsprawled", "ten"):
        p = pops[k]; m = p > 0
        sels = (("all_stations", np.ones(len(fx), bool)),) + ((("stations_on_city", keep),) if k != "today" else ())
        for name, sel in sels:
            n = count_near(fx[sel], fy[sel], X[m], Y[m], FIRE_M)
            fire[f"{k}_{name}"] = float((p[m] * (n > 0)).sum() / p.sum())
        fire[f"{k}_greedy_99"] = greedy_cover(p, X, Y, FIRE_M, 0.99)
    bx = np.array([x for t, x, y in P["bcn"] if t.get("amenity") == "fire_station"])
    by_ = np.array([y for t, x, y in P["bcn"] if t.get("amenity") == "fire_station"])
    n = count_near(bx, by_, X[mask_b], Y[mask_b], FIRE_M)
    fire["barcelona"] = float((bcn[mask_b] * (n > 0)).sum() / bcn_people)
    fire.update(stations_hr=int(len(fx)), stations_on_given_back=int((~keep).sum()), stations_bcn=int(len(bx)),
                lived_in_km2_per_station_today=R["lived_in_km2"]["today"] / len(fx),
                lived_in_km2_per_station_unsprawled=R["lived_in_km2"]["unsprawled"] / keep.sum(),
                lived_in_km2_per_station_bcn=R["lived_in_km2"]["barcelona"] / len(bx))
    R["fire"] = fire

    json.dump(R, open(OUT, "w"), indent=1)

    # summary
    print("people within a 15-minute walk (people-weighted):")
    for k, v in R["walkshed_people"].items():
        print(f"  {k:11} p25 {v['p25']:8,.0f}  p50 {v['p50']:8,.0f}  p75 {v['p75']:8,.0f}   lived-in {R['lived_in_km2'][k]:6.1f} km2")
    print("\nkind                 HR   on-given  per100k HR  BCN   | ppl/place HR  BCN | med within walk: today  unspr(HR) ten(HR) unspr(BCN) BCN")
    for k in kinds:
        print(f"  {k['kind']:19}{k['hr']:5} {k['on_given_back_share'] or 0:6.0%}  {k['hr_per_100k']:7.1f} {k['bcn_per_100k']:6.1f} |"
              f" {k['people_per_place_hr'] or 0:9,.0f} {k['people_per_place_bcn'] or 0:8,.0f} |"
              f" {k['within_walk_today_median']:5.0f} {k['expected_unsprawled_hr_rate']:8.1f} {k['expected_ten_hr_rate']:7.1f}"
              f" {k['expected_unsprawled_bcn_rate']:8.1f} {k['within_walk_bcn_median']:6.0f}")
    print("\njobs on ground given back:", R["jobs_total"])
    for j in sorted(R["jobs_by_sector"], key=lambda j: -(j["share"] or 0)):
        print(f"  {j['sector']:28}{j['jobs']:9,.0f} {j['share'] or 0:6.0%}")
    print("\nfire:", json.dumps({k: (round(v, 3) if isinstance(v, float) else v) for k, v in fire.items()}))


if __name__ == "__main__":
    main()
