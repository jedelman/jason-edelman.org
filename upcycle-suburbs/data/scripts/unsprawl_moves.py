"""Who moves where, and what the ground becomes, in Unsprawled (scripts/unsprawl.py).

Reads the grids the page draws (unsprawl-hr/unsprawl.json: today's and the unsprawled people and land use on 100 m
squares) and writes unsprawl-hr/moves.json for the page's Sankey and chord.

Who moves where. The model says where people live after, not who goes where; this picks the assignment that moves
people the least in all (an optimal transport, earth mover's distance, straight-line kilometres):
  1. Nobody on military land moves (the model's rule 1).
  2. Anyone already living on a square the new city keeps stays, up to the people the square holds after.
  3. Everyone else goes where the total distance moved is least: today's squares and the new city's, each summed into
     400 m cells by city (each at its people's centre), solved exactly (POT's network simplex).
  The distance is as the crow flies, except between the Peninsula and the Southside, which go by the shorter of the
  harbour's two crossings: the Hampton Roads Bridge-Tunnel and the Monitor-Merrimac, located from HRT's own routes over
  the water (961, 966 and 972; 967), shore to shore. Other water (the Elizabeth's branches) costs nothing extra.

Cities. Each 100 m square takes the city of the nearest census point: block groups' population centres (Census 2020)
and LODES workplace blocks. Good away from the lines, approximate along them.

What the ground becomes. Every 100 m square of land, today's class against the page's after class (the new city is
homes, or mixed where it has shops), in km². Unchanged ground is counted but not drawn.

Parking, Norfolk only. Neither model keeps a parking space for anyone, and neither counts the lots. Norfolk's base map
draws every parking lot and driveway (data/raw/parking.geojson, driveways.geojson; fetch_norfolk.py), so for Norfolk
this cuts each one by the 100 m squares and adds up where it falls: on ground given back, on the new city, or on
ground the model leaves alone.

Frame. The 44 x 36 km frame holds only part of some cities. Each city's share of its residents inside it is from the
same census points: block groups whose population centre is in the frame, against all of the city's.

    pip install pot; python3 data/scripts/unsprawl_moves.py      (a minute)
"""
import base64
import csv
import gzip
import json
import os
import sys

import numpy as np
import ot
from scipy.spatial import cKDTree

import twin

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.normpath(os.path.join(HERE, ".."))
PAGE_IN = os.path.join(DATA, "..", "unsprawl-hr", "unsprawl.json")
PAGE_OUT = os.path.join(DATA, "..", "unsprawl-hr", "moves.json")
AGG = 4
CITIES = {"51700": "Newport News", "51650": "Hampton", "51740": "Portsmouth", "51710": "Norfolk",
          "51550": "Chesapeake", "51810": "Virginia Beach", "51800": "Suffolk"}
ORDER = ["Newport News", "Hampton", "Suffolk", "Portsmouth", "Norfolk", "Chesapeake", "Virginia Beach", "Elsewhere"]
PENINSULA = {"Newport News", "Hampton"}
COUNTIES = {"51800": "Suffolk", "51199": "York County", "51735": "Poquoson", "51093": "Isle of Wight", "51095": "James City",
            "51830": "Williamsburg", "51181": "Surry", "51073": "Gloucester", "51115": "Mathews"}
PENINSULA_FIPS = {"51700", "51650", "51199", "51735", "51830", "51095"}   # with York, Poquoson, Williamsburg, James City
# the harbour's crossings, shore to shore (lat, lon): Peninsula end, Southside end. From HRT routes over the water.
CROSSINGS = {"Hampton Roads Bridge-Tunnel": ((36.9823, -76.3020), (36.9669, -76.2975)),
             "Monitor-Merrimac": ((36.9660, -76.4132), (36.9000, -76.4244))}
LAND = {"water": "Water", "open": "Open land", "residential": "Homes", "mixed": "Homes and shops",
        "commercial": "Shops and offices", "industrial": "Industry", "military": "Military", "given back": "Orchard",
        "marsh": "Marsh"}


def parking(c0, c1, cls):
    """Norfolk's parking lots and driveways (km²), by today's and the after class of the 100 m square they fall on."""
    import shapely
    from shapely.geometry import box, shape
    f = twin.FRAMES["hr"]
    ny, nx = c0.shape
    C, X0, YT = twin.CELL_KM, -twin.W_KM / 2, twin.H_KM / 2
    res = {}
    for layer in ("parking", "driveways"):
        A = np.zeros((ny, nx))
        g = json.load(open(os.path.join(DATA, "raw", layer + ".geojson")))
        for ft in g["features"]:
            if not ft["geometry"]:
                continue
            q = shapely.transform(shape(ft["geometry"]), lambda a: np.c_[twin.to_km(f, a[:, 0], a[:, 1])]).buffer(0)
            x0, y0, x1, y1 = q.bounds
            for i in range(max(0, int((YT - y1) // C)), min(ny, int((YT - y0) // C) + 1)):
                for j in range(max(0, int((x0 - X0) // C)), min(nx, int((x1 - X0) // C) + 1)):
                    A[i, j] += q.intersection(box(X0 + j * C, YT - (i + 1) * C, X0 + (j + 1) * C, YT - i * C)).area
        t = np.zeros((len(cls), len(cls)))
        np.add.at(t, (c0.ravel(), c1.ravel()), A.ravel())
        res[layer] = dict(n=len(g["features"]), km2=round(float(A.sum()), 2),
                          by=[[round(float(x), 2) for x in row] for row in t])
    return res


def frame_share(f):
    """Each city's share of its residents (Census 2020, by block group population centre) inside the frame."""
    s, w, n, e = twin.bbox(f)
    inn, tot = {}, {}
    for r in csv.DictReader(open(os.path.join(DATA, "raw", "cenpop", "CenPop2020_Mean_BG51.txt"), encoding="utf-8-sig")):
        c = CITIES.get(r["STATEFP"] + r["COUNTYFP"])
        if not c:
            continue
        p = int(r["POPULATION"])
        tot[c] = tot.get(c, 0) + p
        if s <= float(r["LATITUDE"]) <= n and w <= float(r["LONGITUDE"]) <= e:
            inn[c] = inn.get(c, 0) + p
    return {c: dict(inside=inn.get(c, 0), all=tot[c], share=round(inn.get(c, 0) / tot[c], 3)) for c in ORDER if c in tot}


def unpack(s, dtype, shape):
    return np.frombuffer(gzip.decompress(base64.b64decode(s)), dtype=dtype).reshape(shape)


def solve(P, key="after"):
    """Who moves where and what the ground becomes, for one of the page's after-layouts ("after": four floors;
    "ten": ten floors)."""
    ny, nx = P["ny"], P["nx"]
    cls = P["classes"]
    C = {k: i for i, k in enumerate(cls)}
    c0 = unpack(P["today"]["classes"], np.uint8, (ny, nx))
    c1 = unpack(P[key]["classes"], np.uint8, (ny, nx))
    p0 = unpack(P["today"]["pop"], np.uint16, (ny, nx)) / P["pop_scale"]
    p1 = unpack(P[key]["pop"], np.uint16, (ny, nx)) / P["pop_scale"]
    f = twin.FRAMES["hr"]
    xs = -twin.W_KM / 2 + twin.CELL_KM * (np.arange(nx) + 0.5)
    ys = twin.H_KM / 2 - twin.CELL_KM * (np.arange(ny) + 0.5)
    X, Y = np.meshgrid(xs, ys)

    # cities
    s, w, n, e = twin.bbox(f, pad_km=3)
    ref, fips = [], []
    for r in csv.DictReader(open(os.path.join(DATA, "raw", "cenpop", "CenPop2020_Mean_BG51.txt"), encoding="utf-8-sig")):
        la, lo = float(r["LATITUDE"]), float(r["LONGITUDE"])
        if s <= la <= n and w <= lo <= e:
            ref.append(twin.to_km(f, lo, la)); fips.append(r["STATEFP"] + r["COUNTYFP"])
    for r in csv.DictReader(open(os.path.join(DATA, "raw", "lodes_blocks.csv"))):
        la, lo = float(r["lat"]), float(r["lon"])
        if s <= la <= n and w <= lo <= e:
            ref.append(twin.to_km(f, lo, la)); fips.append(r["block"][:5])
    _, i = cKDTree(np.array(ref)).query(np.c_[X.ravel(), Y.ravel()])
    name = np.array([CITIES.get(fips[j], "Elsewhere") for j in i]).reshape(ny, nx)
    city_i = np.vectorize(ORDER.index)(name)
    north = np.array([fips[j] in PENINSULA_FIPS for j in i]).reshape(ny, nx)
    group = city_i * 2 + north                        # a city's cells, kept apart by shore (only Elsewhere has both)
    cfips = np.array([fips[j] for j in i]).reshape(ny, nx)

    # 1-2: who stays
    mil = c0 == C["military"]
    stay = np.where(mil, p0, np.minimum(p0, p1))
    supply = np.where(mil, 0, p0 - stay)
    demand = np.where(mil, 0, p1 - stay)
    assert abs(supply.sum() - demand.sum()) < 0.001 * supply.sum(), (supply.sum(), demand.sum())  # the page rounds to quarter-people

    # 3: the least total distance, on 400 m cells by city
    def nodes(m):
        out = []
        for a in range(0, ny, AGG):
            for b in range(0, nx, AGG):
                sl = (slice(a, a + AGG), slice(b, b + AGG))
                mm, gg = m[sl], group[sl]
                for g_ in np.unique(gg[mm > 0]):
                    q = mm * (gg == g_)
                    t = q.sum()
                    out.append(((q * X[sl]).sum() / t, (q * Y[sl]).sum() / t, t, g_ // 2, g_ % 2))
        return np.array(out)
    S, D = nodes(supply), nodes(demand)
    a = np.ascontiguousarray(S[:, 2]); b = np.ascontiguousarray(D[:, 2] * S[:, 2].sum() / D[:, 2].sum())
    M = np.hypot(S[:, None, 0] - D[None, :, 0], S[:, None, 1] - D[None, :, 1])
    across = S[:, None, 4] != D[None, :, 4]
    via = np.full(M.shape, np.inf)
    for (pn, ps) in CROSSINGS.values():
        a_ = np.array(twin.to_km(f, pn[1], pn[0])); b_ = np.array(twin.to_km(f, ps[1], ps[0])); L = np.hypot(*(a_ - b_))
        dn = lambda Z, p_: np.hypot(Z[:, 0] - p_[0], Z[:, 1] - p_[1])
        sn, ss, dnn, dss = dn(S, a_), dn(S, b_), dn(D, a_), dn(D, b_)
        # from the Peninsula: to its end, across, on; from the Southside: the other way round
        v = np.where(S[:, None, 4] == 1, sn[:, None] + L + dss[None, :], ss[:, None] + L + dnn[None, :])
        via = np.minimum(via, v)
    M = np.where(across, via, M)
    G = ot.emd(a, b, M, numItermax=10_000_000)
    k = len(ORDER)
    flow = np.zeros((k, k))
    np.add.at(flow, (S[:, 3].astype(int)[:, None].repeat(len(D), 1), D[:, 3].astype(int)[None, :].repeat(len(S), 0)), G)
    stays = np.zeros((k,))
    sm = (stay > 0) & ~mil
    np.add.at(stays, city_i[sm], stay[sm])
    dist = (G * M).ravel()
    gi = G.ravel() > 1e-6
    dd, ww = M.ravel()[gi], G.ravel()[gi]
    o = np.argsort(dd)
    cw = np.cumsum(ww[o]) / ww.sum()
    q = lambda x: float(dd[o][np.searchsorted(cw, x)])
    bands = [(0, 1), (1, 3), (3, 10), (10, 99)]
    band = [float(ww[(dd >= lo) & (dd < hi)].sum()) for lo, hi in bands]
    # per link: median distance
    link_med = {}
    si, di = np.nonzero(G > 1e-6)
    for A_ in range(k):
        for B_ in range(k):
            m = (S[si, 3] == A_) & (D[di, 3] == B_)
            if m.any():
                d_, w_ = M[si[m], di[m]], G[si[m], di[m]]
                oo = np.argsort(d_)
                link_med[f"{A_},{B_}"] = round(float(d_[oo][np.searchsorted(np.cumsum(w_[oo]) / w_.sum(), 0.5)]), 1)
    cross = float(G[across].sum())

    # what the ground becomes
    land = np.zeros((len(cls), len(cls)))
    np.add.at(land, (c0.ravel(), c1.ravel()), 0.01)

    out = dict(
        cities=ORDER, peninsula=sorted(PENINSULA),
        people_today=[round(float(p0[(city_i == j) & ~mil].sum())) for j in range(k)],
        people_after=[round(float(p1[(city_i == j) & ~mil].sum())) for j in range(k)],
        military=round(float(p0[mil].sum())),
        stays=[round(float(x)) for x in stays],
        flow=[[round(float(x)) for x in row] for row in flow],
        link_median_km=link_med,
        movers=round(float(supply.sum())), stayers=round(float(stay[~mil].sum())),
        km_moved=round(float(dist.sum())), median_km=round(q(0.5), 1), p90_km=round(q(0.9), 1),
        bands_km=[dict(lo=lo, hi=hi, people=round(x)) for (lo, hi), x in zip(bands, band)],
        cross_harbour=round(float(cross)),
        same_city=round(float(np.trace(flow))),
        land=dict(classes=cls, names=LAND, km2=[[round(float(x), 2) for x in row] for row in land]),
        method="least total distance moved (optimal transport, straight line); people on kept squares stay; 400 m cells by city",
    )
    if key != "after":
        return out
    ew = {}
    for fp in np.unique(cfips[name == "Elsewhere"]):
        v = float(p0[(cfips == fp) & ~mil].sum())
        if v >= 1: ew[COUNTIES.get(fp, fp)] = round(v)
    out["elsewhere"] = dict(sorted(ew.items(), key=lambda kv: -kv[1]))
    out["parking_norfolk"] = parking(c0, c1, cls)
    out["frame_share"] = frame_share(f)
    return out


def main():
    P = json.load(open(PAGE_IN))
    out = solve(P)
    ten = solve(P, "ten")                                # the same, for the ten-floor layout
    out["ten"] = {x: ten[x] for x in ("people_after", "stays", "flow", "link_median_km", "movers", "stayers", "km_moved",
                                      "median_km", "p90_km", "bands_km", "cross_harbour", "same_city", "land")}
    print("ten floors", json.dumps({x: ten[x] for x in ("movers", "stayers", "median_km", "p90_km", "cross_harbour",
                                                         "same_city", "km_moved", "people_after", "stays")}))
    cls = P["classes"]
    land = np.array(out["land"]["km2"])
    json.dump(out, open(PAGE_OUT, "w"), indent=1)
    print(json.dumps({x: out[x] for x in ("movers", "stayers", "military", "median_km", "p90_km", "cross_harbour",
                                           "same_city", "km_moved", "people_today", "people_after", "stays")}, indent=1))
    print("bands", out["bands_km"])
    for j, r in enumerate(out["flow"]):
        print(f"{ORDER[j]:15s}", r)
    print("land changes (km2):")
    for x in range(len(cls)):
        for y in range(len(cls)):
            if x != y and land[x, y] > 0.5:
                print(f"  {cls[x]:12s} -> {cls[y]:12s} {land[x, y]:7.1f}")


def five():
    """The same solve for the five-floor layout (unsprawl.py rules 8-10: a fifth of the city park). Written to
    data/output/moves_five.json, off the page until the pages are rewritten for it."""
    P = json.load(open(PAGE_IN))
    F = json.load(open(os.path.join(DATA, "output", "unsprawl_five.json")))
    out = solve(dict(P, classes=F["classes"], five=F["five"]), "five")
    json.dump(out, open(os.path.join(DATA, "output", "moves_five.json"), "w"), indent=1)
    print("five floors", json.dumps({x: out[x] for x in ("movers", "stayers", "military", "median_km", "p90_km", "cross_harbour",
                                                         "same_city", "km_moved", "people_today", "people_after", "stays")}, indent=1))
    print("bands", out["bands_km"])
    cls, land = F["classes"], np.array(out["land"]["km2"])
    for x in range(len(cls)):
        for y in range(len(cls)):
            if x != y and land[x, y] > 0.5:
                print(f"  {cls[x]:12s} -> {cls[y]:12s} {land[x, y]:7.1f}")


if __name__ == "__main__":
    five() if sys.argv[1:] == ["five"] else main()
