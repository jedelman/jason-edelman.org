"""One laser tile -> half-metre grids of what stands on the ground: returns by height band, and how many of them the pulse went on past."""
from paths import GHENT
import json, sys, numpy as np, laspy
from scipy.ndimage import distance_transform_edt, gaussian_filter
FT, R = 0.3048, 0.5; X0, Y0, X1, Y1 = -700., -1120., 790., 1130.
ce = json.load(open(GHENT))["meta"]["centre_ft"]
with laspy.open(sys.argv[1]) as r:
    h = r.header; bx = [(h.mins[0] - ce[0]) * FT, (h.mins[1] - ce[1]) * FT, (h.maxs[0] - ce[0]) * FT, (h.maxs[1] - ce[1]) * FT]
    x0, y0, x1, y1 = max(X0, np.floor(bx[0])), max(Y0, np.floor(bx[1])), min(X1, np.ceil(bx[2])), min(Y1, np.ceil(bx[3]))
    if x1 <= x0 or y1 <= y0: print("outside"); sys.exit()
    K = []
    for c in r.chunk_iterator(4_000_000):
        x = (np.asarray(c.x) - ce[0]) * FT; y = (np.asarray(c.y) - ce[1]) * FT; cl = np.asarray(c.classification); m = (x > x0) & (x < x1) & (y > y0) & (y < y1) & ((cl == 1) | (cl == 2))
        K.append(np.column_stack([x[m], y[m], np.asarray(c.z)[m] * FT, cl[m], np.asarray(c.number_of_returns)[m], np.asarray(c.return_number)[m], np.asarray(c.intensity)[m] / 256.]).astype(np.float32))
a = np.concatenate(K); del K; nx, ny = int(round((x1 - x0) / R)), int(round((y1 - y0) / R)); i = np.clip(((a[:, 0] - x0) / R).astype(int), 0, nx - 1); j = np.clip(((a[:, 1] - y0) / R).astype(int), 0, ny - 1); k = j * nx + i; N = nx * ny
g = a[:, 3] == 2; n = np.bincount(k[g], minlength=N).reshape(ny, nx); s = np.bincount(k[g], a[g, 2], N).reshape(ny, nx); G = np.where(n > 0, s / np.maximum(n, 1), np.nan)
ix = distance_transform_edt(np.isnan(G), return_distances=False, return_indices=True); G = gaussian_filter(G[tuple(ix)], 1.0)
v = ~g; H = a[v, 2] - G.ravel()[k[v]]; k = k[v]; mu = a[v, 4] > 1; notlast = a[v, 5] < a[v, 4]; it = a[v, 6]
B = np.arange(0.25, 4.3, .5); b = np.digitize(H, B) - 1; ok = (b >= 0) & (b < 8); q = b[ok] * N + k[ok]
low = np.bincount(q, minlength=8 * N).reshape(8, ny, nx).astype(np.uint16); lowm = np.bincount(q[mu[ok]], minlength=8 * N).reshape(8, ny, nx).astype(np.uint16)
nl = notlast[ok]; lown = np.bincount(q[nl], minlength=8 * N).reshape(8, ny, nx).astype(np.uint16); gs = np.bincount(b[ok] * 0 + k[ok], H[ok] ** 2, N).reshape(ny, nx).astype(np.float32)
hi = H >= 3; nh = np.bincount(k[hi], minlength=N).reshape(ny, nx).astype(np.uint16); nhp = np.bincount(k[hi & notlast], minlength=N).reshape(ny, nx).astype(np.uint16)
top = np.zeros(N, np.float32); np.maximum.at(top, k[(H > 0) & (H < 45)], H[(H > 0) & (H < 45)]); lt = np.zeros(N, np.float32); u = (H > .25) & (H < 4.25); np.maximum.at(lt, k[u], H[u]); li = np.bincount(k[u], it[u], N).reshape(ny, nx).astype(np.float32)
np.savez_compressed(sys.argv[2], x0=x0, y0=y0, ground=G.astype(np.float32), ng=n.astype(np.uint16), low=low, lowm=lowm, lown=lown, h2=gs, nh=nh, nhp=nhp, top=top.reshape(ny, nx), lt=lt.reshape(ny, nx), li=li); print(sys.argv[1][-16:], len(a), "points", nx, ny)
