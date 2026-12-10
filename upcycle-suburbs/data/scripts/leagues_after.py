"""Residents of each Norfolk civic league today and Unsprawled, and what the model makes of their ground.

    cd data/scripts && python3 leagues_after.py [name ...]   # names are substrings; none prints every league

Population and after classes from unsprawl-hr/unsprawl.json; boundaries from data/raw/civic_leagues.geojson.
"""
import sys, os, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import unsprawl_ledger as LG, twin
from rasterio.features import rasterize
from rasterio.transform import from_origin
P = json.load(open(LG.PAGE_IN)); ny, nx, C = P["ny"], P["nx"], P["cell_km"]
Ci = {k: i for i, k in enumerate(P["classes"])}
c0 = LG.unpack(P["today"]["classes"], np.uint8, (ny, nx)); c1 = LG.unpack(P["after"]["classes"], np.uint8, (ny, nx))
p0 = LG.unpack(P["today"]["pop"], np.uint16, (ny, nx)) / 4; p1 = LG.unpack(P["after"]["pop"], np.uint16, (ny, nx)) / 4
f = twin.FRAMES["hr"]; X0, YT = -twin.W_KM / 2, twin.H_KM / 2
tr = from_origin(X0, YT, C, C)
names = []; shapes = []
for k, (ft, q) in enumerate(LG.geoms("civic_leagues", f)):
    names.append(ft["properties"]["LEAGUE"].strip()); shapes.append((q, k + 1))
R = rasterize(shapes, out_shape=(ny, nx), transform=tr, fill=0, all_touched=False)
grp = {"city": [Ci["residential"], Ci["mixed"]], "orchard": [Ci["given back"]], "marsh": [Ci["marsh"]],
       "other": [Ci["industrial"], Ci["military"], Ci["open"], Ci["commercial"], Ci["water"]]}
want = sys.argv[1:]
rows = []
for k, n in enumerate(names):
    m = R == k + 1
    if not m.any(): continue
    tot = p0[m].sum()
    share = {g: float(p0[m & np.isin(c1, v)].sum() / tot) if tot else 0 for g, v in grp.items()}
    rows.append((n, tot, p1[m].sum(), share))
for n, t, a, sh in rows:
    if not want or any(w.lower() in n.lower() for w in want):
        print(f"{n[:38]:38} today {t:7.0f} after {a:7.0f}  " + "  ".join(f"{g} {v*100:4.0f}%" for g, v in sh.items()))
