"""The ledger: what Unsprawled does to Norfolk's ground, surface by surface (scripts/unsprawl.py, four floors).

Norfolk is the one city in the frame whose own GIS maps every hard surface, so it's the one where the change can be
counted rather than estimated. Reads the grids the page draws (unsprawl-hr/unsprawl.json) and the City's layers, and
writes unsprawl-hr/ledger.json for the page's ledger diagram.

Surfaces. The City's layers (fetch_street_life.py, fetch_norfolk.py): building footprints, curb-to-curb road pavement,
parking lots, driveways and sidewalks, drawn onto a 5 m raster aligned with the model's 100 m squares. Where layers
overlap, a building wins, then road, parking, driveway, sidewalk. Each building takes the use of the parcel its
centre falls in (the assessor's property use and class). Land that is none of these is "unpaved": yards, lawns,
parks, woods and vacant lots. Water squares are left out.

What it becomes is the after class of its 100 m square: the new city (homes, or homes with shops), orchard (dry ground
given back), marsh (ground below the 2100 line given back), or unchanged (industry, port, the bases, open land). In the
new city, road pavement stays street and everything else is the city's blocks. The model doesn't draw buildings, so
this says what ground the new city stands on, not which buildings it keeps; street-smarts' /downtown/ draws that for
the core.

Who owns the unpaved ground. Each 5 m of unpaved ground takes the owner of the parcel it lies in, by the assessor's
property class: public is government (federal, state and its universities, the Port, the City and its schools, parks
and cemeteries, the housing authority, the airport, regional authorities and HRSD); private is everything else,
including churches, nonprofits, HOA common land and utility companies. Ground in no parcel is the public right of way.
Federal land is counted separately too: it is public, but most of it is the bases, closed to the public. Unsprawled
keeps today's owner on unchanged squares; who would hold the ground given back is a question the model doesn't answer.

Buildings by use. Each building takes the use of the parcel its centre falls in: single family (the assessor's
single-family detached and attached), other residential (two to four units, condominiums, apartments, co-ops, public
and military housing, parsonages, retirement homes and mobile home parks), mixed use (the assessor's "retail,
apartment over"), commercial (the rest of its commercial uses) and civic and industry (industrial, government,
schools, churches and other untaxed uses, and buildings in no parcel). Unsprawled keeps those roofs on unchanged
squares; the new city's blocks are split by the model's own class for the square: homes, or homes with shops (mixed).
Those are whole blocks, roofs and courtyards together, because the model draws no buildings.

People. The model's residents on Norfolk's squares, today and Unsprawled, for land per resident.

Counts. Properties by the assessor's use, at the parcel's centre: houses (single-family, attached, two to four
units), shops and restaurants, offices, places of worship; Norfolk's mapped parking lots at their centre; LODES 2024
jobs on the squares given back (the model moves them to the nearest square of the new city).

Norfolk is the squares whose nearest census point (block group population centre or LODES workplace block) is in
Norfolk, as in unsprawl_moves.py.

    python3 data/scripts/unsprawl_ledger.py       (about a minute)
"""
import base64
import csv
import gzip
import json
import os

import numpy as np
import pandas as pd
import shapely
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy.spatial import cKDTree
from shapely.geometry import shape

import twin
import unsprawl as U

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.normpath(os.path.join(HERE, ".."))
RAW = os.path.join(DATA, "raw")
PAGE_IN = os.path.join(DATA, "..", "unsprawl-hr", "unsprawl.json")
PAGE_OUT = os.path.join(DATA, "..", "unsprawl-hr", "ledger.json")
PX = 0.005                                          # 5 m, in km
SQ_MI = 2.589988                                    # km² in a square mile

SURF = ["unpaved", "sidewalk", "driveway", "parking", "road", "homes", "work", "industry", "civic", "other"]
S = {k: i for i, k in enumerate(SURF)}
AFTER = ["streets", "blocks", "orchard", "marsh", "unchanged"]
HOMES = {"Single Family - Detached", "Single Family - Attached", "Duplex", "Triplex", "Fourplex", "Condominium",
         "Apartment", "Co-op", "Residential", "Residential Outbuilding"}
HOUSES = {"Single Family - Detached", "Single Family - Attached", "Duplex", "Triplex", "Fourplex"}
SHOPS = {"418", "423", "425", "426", "428", "429", "430", "436", "438"}   # retail, centres, restaurants, markets
OFFICES = {"442", "447", "449"}                                           # offices, medical offices
WORSHIP = {"671"}
USES = ["single", "other_res", "mixed", "commercial", "civic_industry"]
HOME_CODES = {"602", "622", "672", "408", "415"}                          # military and public housing, parsonages,
                                                                          # retirement homes, mobile home parks
PUBLIC = {str(c) for c in range(600, 623)} | {"627", "629"} | {str(c) for c in range(630, 644)} | \
    {str(c) for c in range(650, 668)}                                     # government owners (see "Who owns")
FEDERAL = {"600", "601", "602"}


def unpack(s, dtype, shape_):
    return np.frombuffer(gzip.decompress(base64.b64decode(s)), dtype=dtype).reshape(shape_)


def norfolk_mask(f, X, Y):
    s, w, n, e = twin.bbox(f, pad_km=3)
    ref, fips = [], []
    for r in csv.DictReader(open(os.path.join(RAW, "cenpop", "CenPop2020_Mean_BG51.txt"), encoding="utf-8-sig")):
        la, lo = float(r["LATITUDE"]), float(r["LONGITUDE"])
        if s <= la <= n and w <= lo <= e:
            ref.append(twin.to_km(f, lo, la)); fips.append(r["STATEFP"] + r["COUNTYFP"])
    for r in csv.DictReader(open(os.path.join(RAW, "lodes_blocks.csv"))):
        la, lo = float(r["lat"]), float(r["lon"])
        if s <= la <= n and w <= lo <= e:
            ref.append(twin.to_km(f, lo, la)); fips.append(r["block"][:5])
    _, i = cKDTree(np.array(ref)).query(np.c_[X.ravel(), Y.ravel()])
    return np.array([fips[j] == "51710" for j in i]).reshape(X.shape)


def geoms(layer, f):
    for ft in json.load(open(os.path.join(RAW, layer + ".geojson")))["features"]:
        if ft["geometry"]:
            yield ft, shapely.transform(shape(ft["geometry"]), lambda a: np.c_[twin.to_km(f, a[:, 0], a[:, 1])]).buffer(0)


def main():
    P = json.load(open(PAGE_IN))
    ny, nx, C = P["ny"], P["nx"], P["cell_km"]
    cls = P["classes"]
    Ci = {k: i for i, k in enumerate(cls)}
    c0 = unpack(P["today"]["classes"], np.uint8, (ny, nx))
    c1 = unpack(P["after"]["classes"], np.uint8, (ny, nx))
    f = twin.FRAMES["hr"]
    X0, YT = -twin.W_KM / 2, twin.H_KM / 2
    xs = X0 + C * (np.arange(nx) + 0.5)
    ys = YT - C * (np.arange(ny) + 0.5)
    X, Y = np.meshgrid(xs, ys)
    nor = norfolk_mask(f, X, Y) & (c0 != Ci["water"])
    people = {k: round(float((unpack(P[k]["pop"], np.uint16, (ny, nx)) / 4)[nor].sum())) for k in ("today", "after")}
    after = np.full((ny, nx), -1)
    after[np.isin(c1, [Ci["residential"], Ci["mixed"]])] = 1              # blocks (streets split off below)
    after[c1 == Ci["given back"]] = 2
    after[c1 == Ci["marsh"]] = 3
    after[np.isin(c1, [Ci["industrial"], Ci["military"], Ci["open"]])] = 4
    after[~nor] = -1

    # the raster: Norfolk's squares, 20 x 20 pixels each
    rows, cols = np.nonzero(nor)
    i0, i1, j0, j1 = rows.min(), rows.max() + 1, cols.min(), cols.max() + 1
    k = int(round(C / PX))
    H, W = (i1 - i0) * k, (j1 - j0) * k
    tr = from_origin(X0 + j0 * C, YT - i0 * C, PX, PX)
    R = np.zeros((H, W), np.uint8)

    # parcels and their uses
    a = pd.read_csv(os.path.join(RAW, "assessments.csv"), dtype=str)
    a["code"] = a.property_class_description.str[:3]
    use = {str(r.lrsn): (r.property_use, r.code) for r in a.itertuples()}
    par, par_use = [], []
    for ft, q in geoms("parcels", f):
        u = use.get(str(ft["properties"].get("LRSN")))
        if u:
            par.append(q); par_use.append(u)
    tree = shapely.STRtree(par)

    def kind(u):
        pu, code = u
        if pu in HOMES or code in {"602", "622", "672"}:
            return "homes"
        if pu == "Commercial":
            return "work"
        if pu == "Industrial":
            return "industry"
        if pu == "Non-Taxable":
            return "civic"
        return "other"

    def use_of(u):
        pu, code = u
        if pu.startswith("Single Family"):
            return 0
        if code == "418":
            return 2
        if pu in HOMES or code in HOME_CODES:
            return 1
        if pu == "Commercial":
            return 3
        return 4

    for layer, code in (("sidewalk_areas", "sidewalk"), ("driveways", "driveway"), ("parking", "parking"),
                        ("pavement", "road")):
        rasterize(((q, S[code]) for _, q in geoms(layer, f)), out=R, transform=tr)
    bld = [(q, S[kind(par_use[j[0]]) if len(j := tree.query(q.centroid, predicate="within")) else "other"])
           for _, q in geoms("buildings", f)]
    rasterize(bld, out=R, transform=tr)
    USE = np.full((H, W), 255, np.uint8)
    rasterize(((q, use_of(par_use[j[0]]) if len(j := tree.query(q.centroid, predicate="within")) else 4)
               for _, q in geoms("buildings", f)), out=USE, transform=tr)
    # who owns it: 0 no parcel (the right of way), 1 public, 2 private, 3 federal
    OWN = np.zeros((H, W), np.uint8)
    rasterize(((q, 3 if code in FEDERAL else 1 if code in PUBLIC else 2) for q, (_, code) in zip(par, par_use)),
              out=OWN, transform=tr)

    # surface area by square, then by what the square becomes
    A = np.zeros((len(SURF), ny, nx))
    for s_ in range(len(SURF)):
        m = (R == s_).reshape(i1 - i0, k, j1 - j0, k).sum(axis=(1, 3)) * PX * PX
        A[s_, i0:i1, j0:j1] = m
    A[:, ~nor] = 0
    flow = np.zeros((len(SURF), len(AFTER)))
    for t in range(1, 5):
        flow[:, t] = A[:, after == t].sum(axis=1)
    def by_after(mask):
        m = mask.reshape(i1 - i0, k, j1 - j0, k).sum(axis=(1, 3)) * PX * PX
        g = np.zeros((ny, nx)); g[i0:i1, j0:j1] = m; g[~nor] = 0
        return [round(float(g[after == t].sum()), 3) if t else 0.0 for t in range(len(AFTER))]
    unp = R == S["unpaved"]
    unpaved_public = by_after(unp & (OWN != 2))
    unpaved_federal = by_after(unp & (OWN == 3))
    roofs_by_use = {u: by_after(USE == i) for i, u in enumerate(USES)}
    # the new city's blocks (not road), by the model's class for the square
    nr = (R != S["road"]).reshape(i1 - i0, k, j1 - j0, k).sum(axis=(1, 3)) * PX * PX
    g = np.zeros((ny, nx)); g[i0:i1, j0:j1] = nr; g[~nor] = 0
    blocks_by_class = {"homes": round(float(g[(after == 1) & (c1 == Ci["residential"])].sum()), 3),
                       "mixed": round(float(g[(after == 1) & (c1 == Ci["mixed"])].sum()), 3)}
    flow[S["road"], 0] = flow[S["road"], 1]                                 # the new city's road pavement stays street
    flow[S["road"], 1] = 0

    # counts
    cnt = {k_: [0] * len(AFTER) for k_ in ("houses", "shops", "offices", "worship", "parking_lots")}

    def at(q):
        x, y = q.representative_point().coords[0]
        i, j = int((YT - y) // C), int((x - X0) // C)
        return after[i, j] if 0 <= i < ny and 0 <= j < nx else -1

    for q, (pu, code) in zip(par, par_use):
        t = at(q)
        if t < 0:
            continue
        for k_, hit in (("houses", pu in HOUSES), ("shops", code in SHOPS), ("offices", code in OFFICES),
                        ("worship", code in WORSHIP)):
            if hit:
                cnt[k_][t] += 1
    for _, q in geoms("parking", f):
        t = at(q)
        if t >= 0:
            cnt["parking_lots"][t] += 1
    J = U.jobs_grid(f)
    jobs = {AFTER[t]: round(float(J[after == t].sum())) for t in range(1, 5)}

    land = float(A.sum())
    paved = ["sidewalk", "driveway", "parking", "road"]
    out = dict(
        surfaces=SURF, after=AFTER, km2=[[round(float(x), 3) for x in row] for row in flow],
        land_km2=round(land, 2), squares=int(nor.sum()),
        paved_km2=round(float(flow[[S[p] for p in paved]].sum()), 2),
        paved_given_back_km2=round(float(flow[[S[p] for p in paved]][:, 2:4].sum()), 2),
        roofs_km2=round(float(flow[[S[p] for p in ("homes", "work", "industry", "civic", "other")]].sum()), 2),
        unpaved_public_km2=unpaved_public, unpaved_federal_km2=unpaved_federal,
        roofs_by_use_km2=roofs_by_use, blocks_by_class_km2=blocks_by_class,
        counts=cnt, jobs_on_squares=jobs, sq_mi=SQ_MI, people=people,
        region=dict(built_km2=P["stats"]["built_km2"], given_back_km2=P["stats"]["given_back_km2"],
                    orchard_km2=P["stats"]["classes_after"]["given back"]["km2"],
                    marsh_km2=P["stats"]["classes_after"]["marsh"]["km2"], lived_km2_after=P["stats"]["lived_km2_after"]),
    )
    json.dump(out, open(PAGE_OUT, "w"), indent=1)
    print(json.dumps({x: out[x] for x in out if x not in ("km2",)}, indent=1))
    for s_, row in zip(SURF, flow):
        print(f"{s_:10s}", " ".join(f"{v:7.2f}" for v in row), f"  {row.sum():7.2f}")


if __name__ == "__main__":
    main()
