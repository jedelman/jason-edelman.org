# Points on or within 1.5 m of any footprint (explorer metres), and the ground near it, per tile.
from paths import GHENT
import json, sys, numpy as np, laspy
from shapely.geometry import Polygon
FT = 0.3048
U = json.load(open("union.json")); ce = json.load(open(GHENT))["meta"]["centre_ft"]
R = 0.5; xy = np.array([p for u in U for p in u["poly"]]); x0, y0 = xy.min(0) - 6; x1, y1 = xy.max(0) + 6
nx, ny = int((x1 - x0) / R) + 1, int((y1 - y0) / R) + 1
from PIL import Image, ImageDraw
im = Image.new("1", (nx, ny)); D = ImageDraw.Draw(im)
for u in U:
    P = Polygon(u["poly"]).buffer(0).buffer(4, join_style=2)
    for g in getattr(P, "geoms", [P]): D.polygon([((x - x0) / R, (y - y0) / R) for x, y in g.exterior.coords], fill=1)
M = np.array(im)
tile, out = sys.argv[1], sys.argv[2]; keep = []
with laspy.open(tile) as r:
    for c in r.chunk_iterator(3_000_000):
        x = (np.asarray(c.x) - ce[0]) * FT; y = (np.asarray(c.y) - ce[1]) * FT
        i = ((x - x0) / R).astype(int); j = ((y - y0) / R).astype(int)
        m = (i >= 0) & (j >= 0) & (i < nx) & (j < ny); m[m] = M[j[m], i[m]]
        cl = np.asarray(c.classification); m &= (cl == 1) | (cl == 2) | (cl == 6)
        if m.any(): keep.append(np.column_stack([x[m], y[m], np.asarray(c.z)[m] * FT, cl[m], np.asarray(c.return_number)[m], np.asarray(c.number_of_returns)[m], np.asarray(c.intensity)[m] / 256.]).astype(np.float32))
a = np.concatenate(keep) if keep else np.zeros((0, 7), np.float32); np.save(out, a); print(tile[-16:], len(a))
