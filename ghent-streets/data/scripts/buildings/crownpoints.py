"""One laser tile -> every return over each crown (trees.py's crowns), for clumps.py: which crown, and where, in cm from the grid's corner.
python3 crownpoints.py tile.laz pts/tile.npz, for each tile."""
from paths import GHENT
import json, sys, numpy as np, laspy
FT, R = 0.3048, 0.5; X0, Y0 = -700., -1120.
ce = json.load(open(GHENT))["meta"]["centre_ft"]; W = np.load("crowns.npz")["W"]; NY, NX = W.shape
A = np.load("mosaic.npz"); G, bld = A["ground"], A["bld"]; out = []
with laspy.open(sys.argv[1]) as r:
    for c in r.chunk_iterator(4_000_000):
        x = (np.asarray(c.x) - ce[0]) * FT - X0; y = (np.asarray(c.y) - ce[1]) * FT - Y0; i = (x / R).astype(int); j = (y / R).astype(int)
        m = (x >= 0) & (y >= 0) & (i < NX) & (j < NY) & (np.asarray(c.classification) == 1); i, j, x, y = i[m], j[m], x[m], y[m]
        w = W[j, i]; m2 = (w > 0) & ~bld[j, i].astype(bool); h = np.asarray(c.z)[m][m2] * FT - G[j[m2], i[m2]]; k = (h > .5) & (h < 45)
        out.append(np.column_stack([w[m2][k], x[m2][k] * 100, y[m2][k] * 100, h[k] * 100]).astype(np.int32))
p = np.concatenate(out); np.savez_compressed(sys.argv[2], p=p); print(sys.argv[1][-16:], len(p))
