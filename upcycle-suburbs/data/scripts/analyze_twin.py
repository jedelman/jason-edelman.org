"""Hampton Roads and Barcelona side by side: people, transit and what the ground is used for, on the same frame.

Jason (12-07): "It would be amazing to see a side by side dot map with people AND transit, with the ground color being
classed into industrial, retail/commercial, residential, and mixed. Car free means no household needing one."

Inputs: the 100 m grids (twin_grid.py), the OSM tiles (fetch_twin.py) and the timetables (twin_transit.py).

1. People. GHS-POP on both sides, checked against official counts and rescaled to them: GHS-POP keeps the pattern
   inside each unit, the official count sets the unit's total. Hampton Roads' units are block groups (ACS 2019-23);
   Barcelona's are municipalities (INE, 1 January 2020), which are coarser. Why: GHS-POP's total in the Hampton Roads
   frame is within 1% of the ACS, but it misplaces people (one Norfolk block group gets 15,029 against the ACS's
   199); and it puts 1.83 million people in Barcelona city against the INE's 1.66 million.
2. Ground, per 100 m cell:
     water        less than half land, and next to no one living there
     military     inside an OSM military area (Hampton Roads' bases; a kind of industrial land, kept apart)
     industrial   inside OSM industrial, port or railway land (unless 50 or more people live there); or built over
                  mostly by non-residential buildings, with no shops, food or offices mapped in or beside it
     commercial   built over mostly by non-residential buildings, with shops, food or offices mapped in or beside it
     mixed        homes, and at least two shops or places to eat mapped in the cell
     residential  homes, and fewer than two shops or places to eat
     open         neither built over nor lived in: parks, fields, woods, marsh, airfields, beaches
   "Built over": at least 500 m2 of building footprint (5% of the cell), from GHS-BUILT-S. Whether it is homes is
   decided by the buildings: homes where residential footprint is at least half (GHS-BUILT-S less its non-residential
   part); where too little is built to say, homes if at least 5 people live there (500 per km2); and any cell where 50
   or more people live (5,000 per km2) is homes, whatever its buildings.
   (Drafts that went by residents alone filed 142 km2 of Hampton Roads' houses as industrial, or its malls as homes,
   because GHS-POP spreads people thinly over built-up cells.)
3. The car-free test, as far as straight lines can take it: the share of residents within 500 m of a frequent stop
   (any one route every 15 minutes or better each way in the morning peak), within 500 m of a food shop, and both.
   Straight-line 500 m is about a 7 to 9 minute walk on a street grid; more where streets don't connect.

Writes data/output/twin.json (stats) and car-free-hr/twin.json (what the page at /upcycle-suburbs/car-free-hr/ draws).

    python3 data/scripts/analyze_twin.py
"""
import base64
import glob
import gzip
import json
import os

import numpy as np
import pandas as pd
import shapely
from scipy.ndimage import uniform_filter
from scipy.spatial import cKDTree
from shapely.geometry import LineString, Polygon, box
from shapely.ops import linemerge, polygonize

import twin

HERE = os.path.dirname(__file__)
RAW = os.path.join(HERE, "../raw")
TW = os.path.join(RAW, "twin")
OUT = os.path.join(HERE, "../output")
PAGE = os.path.join(HERE, "../../car-free-hr/twin.json")          # served at /upcycle-suburbs/car-free-hr/
CLASSES = ["water", "open", "residential", "mixed", "commercial", "industrial", "military"]
LIVED, BUILT, DENSE = 5, 500, 50
FOOD_SHOP = {"supermarket", "convenience", "greengrocer", "grocery", "bakery", "butcher", "deli", "seafood",
             "health_food", "frozen_food", "cheese", "pastry", "dairy", "farm", "food", "general"}
EAT = {"restaurant", "cafe", "bar", "pub", "fast_food", "ice_cream", "food_court"}
SERVICE = {"pharmacy", "bank", "marketplace", "post_office", "clinic", "doctors", "dentist", "library"}
WALK_KM = 0.5
MIL = {"base", "naval_base", "airfield", "barracks", "training_area"}


def centres(f):
    xs = -twin.W_KM / 2 + twin.CELL_KM * (np.arange(twin.NX) + 0.5)
    ys = twin.H_KM / 2 - twin.CELL_KM * (np.arange(twin.NY) + 0.5)
    X, Y = np.meshgrid(xs, ys)
    return X, Y


# ---------- people ----------

def units_hr():
    """Block groups of the six cities, with ACS 2019-23 population."""
    from analyze_redlining import acs_bg, block_groups
    G, A = block_groups(), acs_bg()
    return [(g, G[g]["geom"], float(A.loc[g, "people"])) for g in G if g in A.index and A.loc[g, "people"] == A.loc[g, "people"]]


def units_bcn():
    """Municipalities (OSM boundaries), with the INE's population on 1 January 2020."""
    from shapely.geometry import LineString
    from shapely.ops import linemerge, polygonize, unary_union
    ine = {}
    for sr in json.load(open(os.path.join(TW, "osm_admin", "ine_2861.json"))):
        md = {m["T3_Variable"]: m for m in sr["MetaData"]}
        mun = md.get("Municipios", {}).get("Codigo", "")
        if len(mun) == 5 and md.get("Sexo", {}).get("Nombre") == "Total":
            v = [x["Valor"] for x in sr["Data"] if x.get("Anyo") == 2020]
            if v:
                ine[mun] = float(v[0])
    out = []
    for e in json.load(open(os.path.join(TW, "osm_admin", "bcn_munis.json")))["elements"]:
        code = e["tags"].get("ref:ine", "")[:5]
        if code not in ine:
            continue
        lines = [LineString([(q["lon"], q["lat"]) for q in m["geometry"]]) for m in e["members"]
                 if m["type"] == "way" and m.get("role") == "outer" and "geometry" in m]
        g = unary_union(list(polygonize(linemerge(lines))))
        if not g.is_empty:
            out.append((e["tags"]["name"], g, ine[code]))
    return out


def ghs_totals(key, units):
    """GHS-POP summed over each unit, from the raster itself (so units cut by the frame's edge count whole)."""
    import rasterio
    from rasterio.windows import from_bounds
    from twin_grid import tif
    out = []
    with rasterio.open(tif(f"pop_{key}")) as r:
        for _, g, _ in units:
            w, s_, e, n = g.bounds
            win = from_bounds(w, s_, e, n, r.transform).round_offsets().round_lengths()
            a = r.read(1, window=win, boundless=True, fill_value=0)
            tr = r.window_transform(win)
            rows, cols = np.nonzero(a > 0)
            lon = tr.c + (cols + 0.5) * tr.a
            lat = tr.f + (rows + 0.5) * tr.e
            m = shapely.contains_xy(g, lon, lat)
            out.append(float(a[rows[m], cols[m]].sum()))
    return out


def rescale(key, pop):
    """Rescale GHS-POP to official counts: GHS-POP keeps the pattern inside each unit, the official count sets its
    total. Units: block groups (ACS) in Hampton Roads, municipalities (INE) in Barcelona."""
    f = twin.FRAMES[key]
    units = units_hr() if key == "hr" else units_bcn()
    X, Y = centres(f)
    lon, lat = twin.to_lonlat(f, X.ravel(), Y.ravel())
    frame = box(*twin.to_lonlat(f, -twin.W_KM / 2, -twin.H_KM / 2), *twin.to_lonlat(f, twin.W_KM / 2, twin.H_KM / 2))
    units = [u for u in units if u[1].intersects(frame)]
    ghs = ghs_totals(key, units)
    pi, gi = shapely.STRtree([u[1] for u in units]).query(shapely.points(lon, lat), predicate="within")
    flat = pop.ravel().copy()
    rows, moved = [], 0.0
    for k, ((name, g, official), total) in enumerate(zip(units, ghs)):
        cells = pi[gi == k]
        rows.append(dict(unit=name, ghs=total, official=official, inside=bool(g.within(frame))))
        if len(cells) == 0:
            continue
        if total >= 1:
            new = flat[cells] * (official / total)
        else:                                       # GHS-POP has no one here: spread the count evenly
            new = np.full(len(cells), official * (g.intersection(frame).area / g.area) / len(cells))
        moved += np.abs(new - flat[cells]).sum() / 2
        flat[cells] = new
    d = pd.DataFrame(rows)
    full = d[d.inside]
    check = dict(
        units=int(len(d)), units_inside=int(len(full)), ghs=round(full.ghs.sum()), official=round(full.official.sum()),
        corr=round(float(np.corrcoef(full.ghs, full.official)[0, 1]), 3),
        ratio_q=[round(float(x), 2) for x in (full.ghs / full.official).replace(np.inf, np.nan)
                 .quantile([.1, .25, .5, .75, .9])],
        worst=full.assign(diff=full.ghs - full.official).sort_values("diff", ascending=False).head(3)
        [["unit", "ghs", "official"]].round().to_dict("records"),
        people_moved=round(moved), people_before=round(pop.sum()), people_after=round(flat.sum()),
        uncovered=round(float(np.delete(flat, np.unique(pi)).sum())),
    )
    return flat.reshape(pop.shape), check


# ---------- OSM ----------

def tiles(kind, key):
    """The saved tiles: the frame's own, and on the whole ground the ones around it (reach/fetch_whole.py)."""
    return sorted(glob.glob(os.path.join(TW, "osm", f"{kind}_{key}_*.json")) + (glob.glob(os.path.join(TW, "osm", f"{kind}_w*.json")) if twin.WHOLE else []))


def osm_pois(key):
    f = twin.FRAMES[key]
    seen, out = set(), []
    for p in tiles("poi", key):
        for e in json.load(open(p))["elements"]:
            k = (e["type"], e["id"])
            if k in seen:
                continue
            seen.add(k)
            lat, lon = (e["lat"], e["lon"]) if "lat" in e else (e["center"]["lat"], e["center"]["lon"])
            t = e.get("tags", {})
            shop, am, off = t.get("shop"), t.get("amenity"), t.get("office")
            if shop in FOOD_SHOP or am == "marketplace":
                kind = "food"
            elif am in EAT:
                kind = "eat"
            elif shop and shop not in ("no", "vacant"):
                kind = "shop"
            elif am in SERVICE:
                kind = "service"
            elif off and off not in ("no", "vacant"):
                kind = "office"
            else:
                continue
            x, y = twin.to_km(f, lon, lat)
            out.append((x, y, kind))
    return pd.DataFrame(out, columns=["x", "y", "kind"])


def osm_landuse(key):
    f = twin.FRAMES[key]
    polys = {"industrial": [], "military": []}
    seen = set()
    for p in tiles("lu", key):
        for e in json.load(open(p))["elements"]:
            if (e["type"], e["id"]) in seen:
                continue
            seen.add((e["type"], e["id"]))
            t = e.get("tags", {})
            if t.get("landuse") == "military" or t.get("military") in MIL:
                cls = "military"
            elif t.get("landuse") in ("industrial", "port", "railway"):
                cls = "industrial"
            else:                                       # danger areas offshore, gates, single offices
                continue
            gs = []
            if e["type"] == "way" and "geometry" in e:
                r = e["geometry"]
                if len(r) >= 4 and r[0] == r[-1]:
                    gs = [Polygon([twin.to_km(f, q["lon"], q["lat"]) for q in r])]
            elif e["type"] == "relation":               # outer rings may be split over several ways: join them
                lines = [LineString([twin.to_km(f, q["lon"], q["lat"]) for q in m["geometry"]])
                         for m in e.get("members", []) if m.get("role") == "outer" and len(m.get("geometry", [])) > 1]
                gs = list(polygonize(linemerge(lines))) if lines else []
            for g in gs:
                g = g if g.is_valid else g.buffer(0)
                if g.area > 0.001:
                    polys[cls].append(g)
    return polys


def in_polys(polys, X, Y):
    m = np.zeros(X.size, bool)
    if polys:
        tree = shapely.STRtree(polys)
        pi, _ = tree.query(shapely.points(X.ravel(), Y.ravel()), predicate="within")
        m[pi] = True
    return m.reshape(X.shape)


def grid_count(df, kinds):
    a = np.zeros((twin.NY, twin.NX))
    d = df[df.kind.isin(kinds)]
    cx, cy = twin.cell_of(d.x.values, d.y.values)
    ok = (cx >= 0) & (cx < twin.NX) & (cy >= 0) & (cy < twin.NY)
    np.add.at(a, (cy[ok], cx[ok]), 1)
    return a


# ---------- classification and stats ----------

def classify(g, pop, P, LU, X, Y):
    shops_eat = grid_count(P, ["food", "eat", "shop"])
    biz = grid_count(P, ["food", "eat", "shop", "service", "office"])
    biz3 = uniform_filter(biz, 3, mode="constant") * 9
    ind = in_polys(LU["industrial"], X, Y)
    mil = in_polys(LU["military"], X, Y)
    built = g["built"] >= BUILT
    res_led = g["built"] - g["nres"] >= g["nres"]                  # most of the footprint is homes
    homes = (built & res_led) | (~built & (pop >= LIVED)) | (pop >= DENSE)
    c = np.full(pop.shape, CLASSES.index("open"), np.uint8)
    c[homes & (shops_eat < 2)] = CLASSES.index("residential")
    c[homes & (shops_eat >= 2)] = CLASSES.index("mixed")
    nb = built & ~homes
    c[nb & ((biz >= 1) | (biz3 >= 3))] = CLASSES.index("commercial")
    c[nb & (biz < 1) & (biz3 < 3)] = CLASSES.index("industrial")
    c[ind & (pop < 50)] = CLASSES.index("industrial")
    c[mil] = CLASSES.index("military")
    c[(g["land"] < 0.5) & (pop < LIVED)] = CLASSES.index("water")
    return c


def stats(key, pop, c, g, P, T):
    X, Y = centres(twin.FRAMES[key])
    land = g["land"].sum() * 0.01
    people = pop.sum()
    S = dict(name=twin.FRAMES[key]["name"], people=round(people), land_km2=round(land, 1),
             built_km2=round(g["built"].sum() / 1e6, 1), homes_built_km2=round((g["built"] - g["nres"]).sum() / 1e6, 1),
             people_per_land_km2=round(people / land))
    S["homes_footprint_per_resident_m2"] = round(float((g["built"] - g["nres"]).sum() / people), 1)
    S["classes"] = {k: dict(km2=round(float((c == i).sum()) * 0.01, 1), people=round(float(pop[c == i].sum())))
                    for i, k in enumerate(CLASSES)}
    lived = (c == CLASSES.index("residential")) | (c == CLASSES.index("mixed"))
    S["people_per_lived_km2"] = round(float(pop[lived].sum() / (lived.sum() * 0.01)))
    km = uniform_filter(pop, 10, mode="constant") * 100          # people in the surrounding km2
    S["weighted_density"] = round(float((pop * km).sum() / people))
    pts = np.c_[X.ravel(), Y.ravel()]
    w = pop.ravel()

    def share(xy):
        if len(xy) == 0:
            return np.zeros(len(w), bool)
        d, _ = cKDTree(xy).query(pts, distance_upper_bound=WALK_KM)
        return d <= WALK_KM

    stops = pd.DataFrame(T["stops"])
    freq = stops[stops.am >= T["frequent"]]
    near = dict(
        any_stop=share(stops[stops.am > 0][["x", "y"]].values),
        frequent_stop=share(freq[["x", "y"]].values),
        frequent_rail=share(freq[freq["mode"].isin(["rail", "metro", "tram"])][["x", "y"]].values),
        food_shop=share(P[P.kind == "food"][["x", "y"]].values),
    )
    near["both"] = near["frequent_stop"] & near["food_shop"]
    near["any_stop_and_food"] = near["any_stop"] & near["food_shop"]      # if every route already running were frequent
    S["within_500m"] = {k: round(float(w[v].sum() / people), 3) for k, v in near.items()}
    S["within_500m_people"] = {k: round(float(w[v].sum())) for k, v in near.items()}
    S["land_open_share"] = round(float(((c == CLASSES.index("open")) * g["land"]).sum() * 0.01 / land), 3)
    S["pois"] = P.kind.value_counts().to_dict()
    S["stops"] = dict(with_am_service=int((stops.am > 0).sum()), frequent=int(len(freq)))
    return S, near


def poi_check_hr(P):
    """How much of Hampton Roads' retail and food work happens near a shop mapped in OSM? LODES 2024 jobs by block."""
    f = twin.FRAMES["hr"]
    w = pd.read_csv(os.path.join(RAW, "lodes24", "va_wac_S000_JT00_2024.csv.gz"), dtype={"w_geocode": str},
                    usecols=["w_geocode", "CNS07", "CNS18"])
    b = pd.read_csv(os.path.join(RAW, "lodes_blocks.csv"), dtype={"block": str})
    d = w.merge(b, left_on="w_geocode", right_on="block")
    d["x"], d["y"] = twin.to_km(f, d.lon.values, d.lat.values)
    d = d[(d.x.abs() < twin.W_KM / 2) & (d.y.abs() < twin.H_KM / 2)]
    tree = cKDTree(P[P.kind.isin(["food", "eat", "shop"])][["x", "y"]].values)
    dist, _ = tree.query(d[["x", "y"]].values)
    out = {}
    for col, name in (("CNS07", "retail"), ("CNS18", "food_and_lodging")):
        j = d[col].sum()
        out[name] = dict(jobs=int(j), share_within_150m=round(float(d.loc[dist <= 0.15, col].sum() / j), 3),
                         share_within_300m=round(float(d.loc[dist <= 0.3, col].sum() / j), 3))
    out["matched_blocks"] = int(len(d))
    return out


def places(key):
    """Cities, and towns of 60,000 or more (OSM's population tag, used only to choose which to label)."""
    f = twin.FRAMES[key]
    out = []
    for e in json.load(open(os.path.join(TW, "osm_admin", f"places_{key}.json")))["elements"]:
        t = e["tags"]
        pop = int(t.get("population", "0").replace(",", "") or 0) if t.get("population", "").replace(",", "").isdigit() else 0
        if t.get("place") == "city" or pop >= 60000:
            x, y = twin.to_km(f, e["lon"], e["lat"])
            out.append([t["name"], round(x, 2), round(y, 2), pop])
    return sorted(out, key=lambda r: -r[3])


def pack(a, dtype):
    return base64.b64encode(gzip.compress(np.ascontiguousarray(a, dtype=dtype).tobytes(), 9)).decode()


def main():
    out, page = {}, dict(w_km=twin.W_KM, h_km=twin.H_KM, nx=twin.NX, ny=twin.NY, cell_km=twin.CELL_KM,
                          classes=CLASSES, frames={})
    for key, f in twin.FRAMES.items():
        g = dict(np.load(os.path.join(TW, f"grid_{key}.npz")))
        X, Y = centres(f)
        pop = g["pop"]
        pop, check = rescale(key, pop)
        P = osm_pois(key)
        LU = osm_landuse(key)
        c = classify(g, pop, P, LU, X, Y)
        T = json.load(open(os.path.join(TW, f"transit_{key}.json")))
        S, near = stats(key, pop, c, g, P, T)
        S["census_check"] = check
        if key == "hr":
            S["poi_check"] = poi_check_hr(P)
        out[key] = S
        print(json.dumps(S, indent=1)[:2500])
        routes = [dict(m=r["mode"], n=r["name"], f=r["feed"], am=r["am"],
                       l=[[v for p in line for v in (round(p[0], 2), round(p[1], 2))] for line in r["lines"]])
                  for r in T["routes"]]
        stops = [[round(s["x"], 2), round(s["y"], 2), s["am"], "brmtf".index(s["mode"][0])] for s in T["stops"]]
        page["frames"][key] = dict(
            name=f["name"], lon0=f["lon0"], lat0=f["lat0"], classes=pack(c, np.uint8),
            pop=pack(np.round(pop * 4).clip(0, 65535), np.uint16), pop_scale=4,
            near=pack(near["frequent_stop"].reshape(pop.shape) + near["food_shop"].reshape(pop.shape) * 2,
                      np.uint8),                                  # bit 1: frequent stop, bit 2: food shop
            routes=routes, stops=stops, stats=S, places=places(key))
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, "twin.json"), "w") as fh:
        json.dump(out, fh, indent=1)
    os.makedirs(os.path.dirname(PAGE), exist_ok=True)
    with open(PAGE, "w") as fh:
        json.dump(page, fh, separators=(",", ":"))
    print(f"page data {os.path.getsize(PAGE) / 1e3:.0f} kB")


if __name__ == "__main__":
    main()
