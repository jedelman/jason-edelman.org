"""Robberies per shop, by how many shops are nearby. Norfolk, 2022 to 2026.

We asked: "our measure should be robberies per shop - so shopkeepers can rest assured they're safer in a crowd."
Robbery is a violent crime (force or the threat of it, against a person). The police split it into robbery of a
business, of an individual (a mugging), carjacking and home invasion. Business robberies are counted per storefront,
by the number of storefronts within 400 m, with two independent storefront counts (the assessor's storefront parcels
and OpenStreetMap's shops). Robberies of individuals are counted per resident, by residents per km2 nearby.

Data: Norfolk Police incident reports (data.norfolk.gov, r7bn-2egr), fetched with
  curl -G https://data.norfolk.gov/resource/r7bn-2egr.json --data-urlencode "$where=starts_with(offense, 'ROBBERY')" \
       --data-urlencode '$limit=50000' -o ../raw/norfolk_police/robberies.json
Incidents are placed at their hundred block (the mean of the assessor's parcels on that block face).
Run from upcycle-suburbs/data/scripts:  python3 robbery_per_shop.py"""
import json, glob, collections, sys, re
import numpy as np, pandas as pd
from pyproj import Transformer
from scipy.ndimage import convolve
sys.path.insert(0, ".")
import twin
from unsprawl_ledger import norfolk_mask

ROB = sys.argv[1] if len(sys.argv) > 1 else "../raw/norfolk_police/robberies.json"
OUT = {}
f = twin.FRAMES["hr"]
NX, NY, C = twin.NX, twin.NY, twin.CELL_KM

def cell(lon, lat):
    x, y = twin.to_km(f, np.asarray(lon), np.asarray(lat))
    j = ((x + twin.W_KM / 2) / C).astype(int); i = ((twin.H_KM / 2 - y) / C).astype(int)
    return i, j

# address points from the assessor (block number -> centroid of that block's parcels)
a = pd.read_csv("../raw/assessments.csv", dtype=str, usecols=["gpin", "property_street_number", "property_street_name", "property_street_type", "property_class_description"])
p = pd.read_csv("../raw/norfolk_parcels_joined.csv", dtype={"gpin": str}, usecols=["gpin", "x", "y"])
a = a.merge(p, on="gpin").dropna(subset=["x", "y", "property_street_number", "property_street_name"])
t = Transformer.from_crs(2284, 4326, always_xy=True)
a["lon"], a["lat"] = t.transform(a.x.values, a.y.values)
a["num"] = pd.to_numeric(a.property_street_number.str.extract(r"(\d+)")[0], errors="coerce")
SUF = {"AVENUE": "AV", "AVE": "AV", "STREET": "ST", "ROAD": "RD", "DRIVE": "DR", "BOULEVARD": "BLVD", "HIGHWAY": "HWY",
       "LANE": "LA", "LN": "LA", "TERRACE": "TERR", "TER": "TERR", "COURT": "CT", "CIRCLE": "CIR", "PLACE": "PL",
       "PARKWAY": "PKWY", "CRESCENT": "CRES", "GARDENS": "GDNS", "TRAIL": "TRL", "SQUARE": "SQ", "POINT": "PT"}
def norm(s):
    w = re.sub(r"[^A-Z0-9 ]", " ", (s or "").upper()).split()
    if len(w) > 1 and w[0] in ("E", "W", "N", "S", "EAST", "WEST", "NORTH", "SOUTH"): w = w[1:]   # the assessor drops directions
    w = [SUF.get(x, x) for x in w]
    while len(w) > 2 and w[-1] == w[-2]: w = w[:-1]                                                   # "DRIVE DRIVE"
    w = ["SAINT" if x == "ST" and i == 0 else x for i, x in enumerate(w)]
    return " ".join(w)
a["street"] = (a.property_street_name.str.strip().str.upper() + " " + a.property_street_type.fillna("").str.strip().str.upper()).map(norm)
a["block"] = (a.num // 100 * 100)
a = a.dropna(subset=["num"])
g0 = a.groupby(["street", "block"])
blk = g0[["lon", "lat"]].mean()
spread = g0.apply(lambda d: np.hypot((d.lon.max() - d.lon.min()) * 89, (d.lat.max() - d.lat.min()) * 111))   # km
ambig = set(spread[spread > 0.6].index)          # same name and block on both sides of a direction split (E/W Little Creek)
def split_side(key, d):
    """For a block number used on both sides of a split, the parcels on the side the prefix names (E/W by longitude, N/S by latitude)."""
    z = a.loc[g0.groups[key]]
    col = "lon" if d in ("E", "W") else "lat"
    v = np.sort(z[col].values); cut = v[np.argmax(np.diff(v))] if len(v) > 1 else v[0]
    side = z[z[col] > cut] if d in ("E", "N") else z[z[col] <= cut]
    return side[["lon", "lat"]].mean() if len(side) else None
blocks_of = {k: np.array(sorted(v)) for k, v in a.groupby("street")["block"].unique().items()}

R = json.load(open(ROB))
rows = []
for r in R:
    y = r["date_occu"][:4]
    if y < "2022": continue
    s = norm(r.get("street"))
    n = pd.to_numeric(r.get("streetno"), errors="coerce")
    ll, how = None, "none"
    if s and pd.notna(n) and s in blocks_of:
        bk = n // 100 * 100
        cand = blocks_of[s]; near = cand[np.argmin(np.abs(cand - bk))]
        if abs(near - bk) <= 300 and (s, near) not in ambig:
            ll = blk.loc[(s, near)]; how = "block" if near == bk else "near block"
        elif abs(near - bk) <= 300:
            d = re.sub(r"[^A-Z ]", " ", (r.get("street") or "").upper()).split()[:1]
            d = {"EAST": "E", "WEST": "W", "NORTH": "N", "SOUTH": "S"}.get(d[0], d[0]) if d else ""
            if d in ("E", "W", "N", "S"):
                ll = split_side((s, near), d); how = "split side" if ll is not None else "ambiguous"
            else: how = "ambiguous"
    if ll is None: rows.append(dict(kind=r["offense"], how=how, street=s, no=r.get("streetno"))); continue
    rows.append(dict(kind=r["offense"], how=how, lon=ll.lon, lat=ll.lat, street=s, no=r.get("streetno"), year=y))
D = pd.DataFrame(rows)
print("match:", D.how.value_counts().to_dict(), "of", len(D))
G = D[D.how.isin(["block", "near block", "split side"])].copy()
print("placed by kind:", G.kind.value_counts().to_dict(), "| all by kind:", D.kind.value_counts().to_dict())
print("unplaced streets:", D[~D.how.isin(["block", "near block", "split side"])].street.value_counts().head(15).to_dict())
G["i"], G["j"] = cell(G.lon.values, G.lat.values)

from scipy.spatial import cKDTree
dates = pd.to_datetime([r["date_occu"][:10] for r in R if r["date_occu"][:4] >= "2022"])
YEARS = (dates.max() - dates.min()).days / 365.25
print(f"window {dates.min().date()} to {dates.max().date()} = {YEARS:.2f} years")
def km(lon, lat):
    x, y = twin.to_km(f, np.asarray(lon, float), np.asarray(lat, float)); return np.c_[x, y]

# storefronts, two independent counts: the assessor's storefront parcels, and OpenStreetMap's shops
SF = ("418", "420", "421", "422", "423", "425", "426", "427", "428", "429", "430", "431", "435", "436", "437", "438",
      "439", "440", "444", "445", "452")
A = a[a.property_class_description.str[:3].isin(SF)].copy()
A["conv"] = A.property_class_description.str[:3].isin(["428", "438"])
KEEP = {"restaurant", "fast_food", "cafe", "bar", "pub", "bank", "pharmacy", "ice_cream", "fuel", "post_office"}
shops = []
for fn in sorted(glob.glob("../raw/twin/osm/poi_hr_*.json")):
    for e in json.load(open(fn))["elements"]:
        tg = e.get("tags", {})
        if ("shop" in tg and tg["shop"] != "vacant") or tg.get("amenity") in KEEP:
            lat = e.get("lat") or e.get("center", {}).get("lat"); lon = e.get("lon") or e.get("center", {}).get("lon")
            if lat: shops.append((lon, lat, tg.get("shop") or tg.get("amenity")))
O = pd.DataFrame(shops, columns=["lon", "lat", "kind"]).drop_duplicates(["lon", "lat"])
O["conv"] = O.kind.isin(["convenience", "fuel"])
X0, Y0 = np.meshgrid((np.arange(NX) + .5) * C - twin.W_KM / 2, twin.H_KM / 2 - (np.arange(NY) + .5) * C)
nmask = norfolk_mask(f, X0, Y0)
def in_norfolk(df):
    i, j = cell(df.lon.values, df.lat.values); ok = (i >= 0) & (i < NY) & (j >= 0) & (j < NX)
    out = np.zeros(len(df), bool); out[ok] = nmask[i[ok], j[ok]]; return out
O = O[in_norfolk(O)].reset_index(drop=True)
BR = G[G.kind == "ROBBERY - BUSINESS"].reset_index(drop=True)
print(f"business robberies placed: {len(BR)}; storefront parcels: {len(A)} ({A.conv.sum()} convenience or gas); OSM shops in Norfolk: {len(O)} ({O.conv.sum()} convenience or gas)")

def per_shop(S, name, R_m=0.25, crowd_m=0.4, bands=((1, 5), (5, 15), (15, 40), (40, 1000))):
    P = km(S.lon, S.lat); T = cKDTree(P)
    crowd = np.array([len(x) for x in T.query_ball_point(P, crowd_m)])          # storefronts within 400 m, itself included
    d, k = T.query(km(BR.lon, BR.lat))
    hit = d <= R_m
    n_rob = np.bincount(k[hit], minlength=len(S))
    print(f"\n[{name}] business robberies within {int(R_m*1000)} m of a storefront: {hit.sum()} of {len(BR)}")
    print(f"  {'storefronts within 400 m':>26} {'storefronts':>11} {'robberies':>9} {'per 100 a year':>15} {'conv/gas share':>15}")
    for lo, hi in bands:
        b = (crowd >= lo) & (crowd < hi)
        print(f"  {f'{lo}-{hi-1}' if hi < 1000 else f'{lo}+':>26} {b.sum():>11} {n_rob[b].sum():>9} {n_rob[b].sum()/b.sum()/YEARS*100:>15.2f} {S.conv.values[b].mean():>15.0%}")
    c = S.conv.values
    print(f"  convenience/gas: {c.sum()} storefronts, {n_rob[c].sum()} robberies -> {n_rob[c].sum()/c.sum()/YEARS*100:.1f} per 100 a year; all others {n_rob[~c].sum()/(~c).sum()/YEARS*100:.2f}")
    for lo, hi in bands:
        b = (crowd >= lo) & (crowd < hi) & ~c
        if b.sum(): print(f"    others only, {lo}-{hi-1}: {n_rob[b].sum()/b.sum()/YEARS*100:.2f} per 100 a year ({b.sum()} storefronts)")
    rows = []
    for lo, hi in bands:
        b = (crowd >= lo) & (crowd < hi)
        bo = b & ~c
        rows.append(dict(shops_nearby=[lo, None if hi >= 1000 else hi - 1], storefronts=int(b.sum()), robberies=int(n_rob[b].sum()),
                         per_100_a_year=round(n_rob[b].sum() / b.sum() / YEARS * 100, 2),
                         others_per_100_a_year=round(n_rob[bo].sum() / bo.sum() / YEARS * 100, 2) if bo.sum() else None,
                         convenience_or_gas_share=round(float(c[b].mean()), 3)))
    return dict(placed_within_250m=int(hit.sum()), bands=rows,
                convenience_or_gas=dict(storefronts=int(c.sum()), robberies=int(n_rob[c].sum()),
                                        per_100_a_year=round(n_rob[c].sum() / c.sum() / YEARS * 100, 2)),
                others=dict(storefronts=int((~c).sum()), robberies=int(n_rob[~c].sum()),
                            per_100_a_year=round(n_rob[~c].sum() / (~c).sum() / YEARS * 100, 2)))
OUT["assessor"] = per_shop(A.reset_index(drop=True), "assessor storefront parcels")
OUT["osm"] = per_shop(O, "OpenStreetMap shops")

# concentration: block faces
bb = BR.groupby(["street", "no"]).size().sort_values(ascending=False)
blkconv = A.groupby(["street", "block"]).conv.any()
BR["blk"] = list(zip(BR.street, pd.to_numeric(BR["no"], errors="coerce") // 100 * 100))
onc = BR.blk.map(lambda k: bool(blkconv.get(k, False)))
nblk_sf = A.groupby(["street", "block"]).ngroups
print(f"\nconcentration: {len(BR)} business robberies on {BR.blk.nunique()} block faces; top 10 faces hold {bb.head(10).sum()} ({bb.head(10).sum()/len(BR):.0%})")
print(f"on a block face with a convenience store or gas station (assessor): {onc.sum()} ({onc.mean():.0%}); such faces are {blkconv.sum()} of {nblk_sf} storefront faces ({blkconv.mean():.0%})")

# robberies of people: per resident, leaving out the bases (policed by the Navy, not by Norfolk)
U = json.load(open("../../unsprawl-hr/unsprawl.json"))
from unsprawl_ledger import unpack
cls = unpack(U["today"]["classes"], np.uint8, (U["ny"], U["nx"]))
pop = np.load("../raw/twin/grid_hr.npz")["pop"]
assert cls.shape == pop.shape, (cls.shape, pop.shape)
def disc(r):
    k = np.arange(-r, r + 1); return ((k[:, None] ** 2 + k[None, :] ** 2) <= r * r).astype(float)
civ = pop * (cls != 6)
p800 = convolve(civ, disc(8), mode="constant") / (np.pi * 0.8 ** 2)     # residents per km2 within 800 m
rob = np.zeros((NY, NX))
z = G[G.kind == "ROBBERY - INDIVIDUAL"]; zi, zj = cell(z.lon.values, z.lat.values)
ok = (zi >= 0) & (zi < NY) & (zj >= 0) & (zj < NX); np.add.at(rob, (zi[ok], zj[ok]), 1)
robs = convolve(rob, disc(8), mode="constant")                                 # robberies within 800 m of the cell
m = nmask & (cls != 6) & (civ > 0)
print("\nrobberies of people per 10,000 residents a year, by residents per km2 within 800 m (bases left out)")
print("  (each cell's rate uses robberies and residents within 800 m; weighted by residents)")
for lo, hi in ((0, 1500), (1500, 2500), (2500, 3500), (3500, 5000), (5000, 1e9)):
    b = m & (p800 >= lo) & (p800 < hi)
    rate = (robs[b] / (convolve(civ, disc(8), mode="constant")[b]) * civ[b]).sum() / civ[b].sum() / YEARS * 1e4
    print(f"  {int(lo):>5}-{(str(int(hi)) if hi < 1e8 else '+'):<6} {int(civ[b].sum()):>7} residents -> {rate:5.1f}")
    OUT.setdefault("individual_per_10k_residents", []).append(dict(residents_per_km2=[lo, None if hi > 1e8 else hi], residents=int(civ[b].sum()), per_10k_a_year=round(float(rate), 1)))

# robberies on roads built for cars: the posted speed limit of the street each robbery is placed on (city street layer)
from shapely.geometry import shape, Point
gs = json.load(open("../raw/streets.geojson"))
segs = collections.defaultdict(list)
for ft in gs["features"]:
    pp = ft["properties"]
    if ft.get("geometry") and pp.get("SPEEDLIMIT"): segs[norm(pp.get("FULLNAME"))].append((shape(ft["geometry"]), pp["SPEEDLIMIT"]))
def km_len(geom):
    c = np.asarray(geom.coords if geom.geom_type == "LineString" else [q for l in geom.geoms for q in l.coords])
    return float(np.sum(np.hypot(np.diff(c[:, 0]) * 89.0, np.diff(c[:, 1]) * 111.0)))
def sband(v): return "25 or less" if v <= 25 else ("30" if v <= 30 else ("35" if v <= 35 else ("40" if v <= 40 else "45+")))
BANDS = ["25 or less", "30", "35", "40", "45+"]
Lkm = collections.Counter()
for v in segs.values():
    for geom, sp in v: Lkm[sband(sp)] += km_len(geom)
def speed_of(r):
    v = segs.get(r.street)
    if not v: return None
    q = Point(r.lon, r.lat); geom, sp = min(v, key=lambda t: t[0].distance(q))
    return sp if geom.distance(q) < 0.003 else None
G["speed"] = [speed_of(r) for r in G.itertuples()]
H = G.dropna(subset=["speed"])
tot = sum(Lkm.values())
print(f"\nby posted speed limit ({len(H)} of {len(G)} placed robberies matched to a street segment)")
spd = dict(matched=int(len(H)), street_km_share={b: round(Lkm[b] / tot, 3) for b in BANDS}, by_kind={})
for k in ["ALL"] + sorted(H.kind.unique()):
    z = H if k == "ALL" else H[H.kind == k]
    spd["by_kind"][k.replace("ROBBERY - ", "")] = {b: round(float((z.speed.map(sband) == b).mean()), 3) for b in BANDS}
    print(f"  {k.replace('ROBBERY - ', ''):>14}: " + "  ".join(f"{b} {(z.speed.map(sband) == b).mean():.0%}" for b in BANDS))
fast = H.speed >= 35; carj = H.kind == "ROBBERY - CARJACKING"
spd.update(on_35_plus=int(fast.sum()), carjacking_or_35_plus=int((fast | carj).sum()))
print(f"  street km by band: " + "  ".join(f"{b} {Lkm[b]/tot:.0%}" for b in BANDS))
print(f"  on roads posted 35+: {fast.mean():.0%}; carjackings or on roads posted 35+: {(fast | carj).mean():.0%}")
OUT["by_posted_speed"] = spd

OUT.update(window=[str(dates.min().date()), str(dates.max().date())], years=round(YEARS, 2),
           incidents=int(len(D)), placed=int(len(G)), by_kind=D.kind.value_counts().to_dict(), placed_by_kind=G.kind.value_counts().to_dict(),
           business_concentration=dict(robberies=int(len(BR)), block_faces=int(BR.blk.nunique()), top10_faces=int(bb.head(10).sum()),
                                       on_face_with_convenience_or_gas=int(onc.sum()), faces_with_convenience_or_gas=int(blkconv.sum()),
                                       storefront_faces=int(nblk_sf)))
json.dump(OUT, open("../output/robbery_per_shop.json", "w"), indent=1)
print("wrote ../output/robbery_per_shop.json")
