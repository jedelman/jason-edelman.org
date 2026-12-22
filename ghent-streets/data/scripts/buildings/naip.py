"""Near-infrared and colour over all of the Ghent model, from USDA NAIP, with fetch_naip.py's own request code."""
from paths import NAIP
import sys, os, numpy as np
sys.path.insert(0, NAIP); import fetch_naip as F
from concurrent.futures import ThreadPoolExecutor
ce = (12127014.3, 3481056.8); FT = .3048; x0, y0 = ce[0] - 700 / FT, ce[1] - 1120 / FT; NX, NY, W = 3, 4, 2000
qq = F.quads(x0, y0, 8000); print([q[1:] for q in qq]); m = int(W / F.FETCH); full = np.zeros((NY * m, NX * m, 4), np.uint8); ok = np.zeros((NY * m, NX * m), bool)
def one(ij):
    i, j = ij; b, v = F.export(x0 + j * W, y0 + i * W, W, [q[0] for q in qq]); full[i * m:(i + 1) * m, j * m:(j + 1) * m] = b[::-1]; ok[i * m:(i + 1) * m, j * m:(j + 1) * m] = v[::-1]; return v.mean()
with ThreadPoolExecutor(2) as ex: print([round(float(v), 3) for v in ex.map(one, [(i, j) for i in range(NY) for j in range(NX)])])
np.savez_compressed("naip/ghent_all.npz", px=full, valid=ok, x0=-700., y0=-1120., cell=F.FETCH * FT, dates=np.array(sorted({q[2] for q in qq}))); print("saved", sorted({q[2] for q in qq}))
