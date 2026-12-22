"""Each tree's own shape, from the returns over its crown (crownpoints.py's pts/*.npz). Writes clumps.npz, a row for each crown:
  base    how high its branches start, metres (nan where too few returns say)
  c, at   its clumps of branches, [x, y, z, half-width, half-height] in decimetres from the grid's corner, c[at[k]:at[k + 1]]
The clumps are k-means on the returns, a few in a small crown and up to fourteen in a great one. The flight was in winter, so
they're where the wood is; in summer the leaves hang there. (Its trunk isn't here: the columns of returns that look like trunks
land no nearer the City's own points than the middle of the crown does, 2.3 m against 2.1, however sure the column.)"""
import glob, numpy as np
from multiprocessing import Pool
C = np.load("crowns.npz"); H, Rr, GREEN = C["h"].astype(float), C["r"], C["nd"]; n = len(H)  # read here, once: the workers share them
P = np.concatenate([np.load(f)["p"] for f in sorted(glob.glob("pts/*.npz"))]); P = P[np.argsort(P[:, 0], kind="stable")]; AT = np.searchsorted(P[:, 0], np.arange(1, n + 2))


def branches_start(z, h):
    """From the returns' heights: the lowest run of three half-metres holding a fair share of what the crown's fullest hold."""
    top = int(h / .5); p = np.bincount((z / .5).astype(int), minlength=top + 1)[:top + 1].astype(float); p[:4] = 0  # under 2 m: shrubs, fences, cars, people
    if p.sum() < 60: return np.nan
    q = np.convolve(p, [.25, .5, .25], "same"); on = q >= .2 * np.percentile(q[4:], 90)  # a trunk alone sends back far fewer
    run = lo = 0
    for b in range(4, int(.6 * top)):  # bare trunk over a shrub: start above it (unless most of the wood is below, on a tree of two storeys)
        run = 0 if on[b] else run + 1
        if run >= 2 and on[4:b - 1].any() and p[:b].sum() < .4 * p.sum(): lo = b
    run = 0
    for b in range(max(4, lo), top + 1):
        run = run + 1 if on[b] else 0
        if run == 3: return min((b - 2) * .5, h - max(.35 * h, 1.2))  # a crown is at least a third of the tree
    return np.nan


def one(k):
    q = P[AT[k]:AT[k + 1], 1:] / 100.0
    if len(q) < 30 or H[k] < 3 or GREEN[k] < 0: return np.nan, None
    q = q[q[:, 2] < H[k] + .5]; base = branches_start(q[:, 2], H[k]); low = base if base == base else min(2.0, .3 * H[k]); a = q[q[:, 2] >= low]
    if len(a) < 20: return base, None
    rng = np.random.default_rng(k)
    vox = len(np.unique((a // 1.0).astype(int), axis=0)); K = int(np.clip(round(.75 * vox ** .38), 2, 14))
    b = a[rng.choice(len(a), min(len(a), 900), False)]; f = b * [1, 1, 1.5]  # leaves lie in layers: heights count for more
    c = [f[np.argmax(f[:, 2])]]
    while len(c) < K: d = np.min([((f - x) ** 2).sum(1) for x in c], 0); c.append(f[rng.choice(len(f), p=d / d.sum())])
    c = np.array(c)
    for _ in range(14):
        w = np.argmin(((f[:, None] - c[None]) ** 2).sum(2), 1); c = np.array([f[w == i].mean(0) if (w == i).any() else c[i] for i in range(K)])
    out = []
    for i in range(K):
        m = b[w == i]
        if len(m) < 4: continue
        s = m.std(0); r = max(.55, 1.5 * np.hypot(s[0], s[1])); out.append([*m.mean(0), r, float(np.clip(2.2 * s[2], .42 * r, 1.1 * r))])
    return base, np.array(out)


if __name__ == "__main__":
    with Pool(4) as pool: R = pool.map(one, range(n), 50)
    base = np.array([r[0] for r in R])
    L = [len(r[1]) if r[1] is not None else 0 for r in R]; c = np.concatenate([r[1] for r in R if r[1] is not None and len(r[1])])
    np.savez_compressed("clumps.npz", base=base, at=np.concatenate([[0], np.cumsum(L)]), c=np.round(c * 10).astype(np.int16))
    L = np.array(L); print("crowns with clumps", (L > 0).sum(), "of", n, "| clumps", L.sum(), "| per tree", np.percentile(L[L > 0], [10, 50, 90]))
