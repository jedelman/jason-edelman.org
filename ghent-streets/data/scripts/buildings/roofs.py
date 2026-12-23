"""Measured roofs: the planes of each building's roof, from the USGS LiDAR over its footprint.

For each footprint: find the planes in its roof points (region growing from local fits), square them to the building's
own axes, cut the footprint along the lines where planes meet and along the steps between them, and give each piece the
plane its points lie on. Out: faces [{ring, a, b, c}] with z = a*x + b*y + c, metres above the ground beside the building.
"""
import json, math, sys, os, time
import numpy as np
from collections import Counter, defaultdict
from scipy.spatial import cKDTree
from scipy import ndimage
from shapely.geometry import Polygon, LineString, MultiLineString, Point, box
from shapely.ops import unary_union, polygonize
from shapely import contains_xy, affinity, set_precision
np.seterr(all="ignore")

def main_axis(poly):
    """The direction most of the footprint's edges run, mod 90 degrees."""
    r = np.array(poly.exterior.coords); d = np.diff(r, axis=0); L = np.hypot(*d.T); a = np.arctan2(d[:, 1], d[:, 0])
    s = (L ** 1.5 * np.exp(4j * a)).sum(); th = np.angle(s) / 4
    # refine: length-weighted mean of the edges within 8 degrees
    dev = (a - th + math.pi / 4) % (math.pi / 2) - math.pi / 4; m = np.abs(dev) < math.radians(8)
    return th + (dev[m] * L[m]).sum() / max(L[m].sum(), 1e-9)

def fit(p):
    A = np.column_stack([p[:, 0], p[:, 1], np.ones(len(p))]); s, *_ = np.linalg.lstsq(A, p[:, 2], rcond=None); return s

def planes_in(p, rng, tol=0.09, min_area=1.3, max_planes=26):
    """[(a, b, c), mask] by growing from locally flat seeds; p is u, v, z. Returns planes and a label per point."""
    n = len(p); lab = np.full(n, -1); P = []
    if n < 25: return P, lab
    t = cKDTree(p[:, :2]); k = min(14, n)
    dist, nb = t.query(p[:, :2], k=k)
    q = p[nb]; m = q.mean(1, keepdims=True); d = q - m
    # local plane z = a u + b v
    Suu = (d[..., 0] ** 2).sum(1); Svv = (d[..., 1] ** 2).sum(1); Suv = (d[..., 0] * d[..., 1]).sum(1)
    Suz = (d[..., 0] * d[..., 2]).sum(1); Svz = (d[..., 1] * d[..., 2]).sum(1); det = Suu * Svv - Suv ** 2 + 1e-9
    a = (Suz * Svv - Svz * Suv) / det; b = (Svz * Suu - Suz * Suv) / det
    res = np.sqrt(((d[..., 2] - a[:, None] * d[..., 0] - b[:, None] * d[..., 1]) ** 2).mean(1))
    ok = (res < 0.07) & (np.hypot(a, b) < 2.6); c = m[:, 0, 2] - a * m[:, 0, 0] - b * m[:, 0, 1]
    dens = n / max(len(np.unique(np.floor(p[:, :2] / 0.5), axis=0)) * 0.25, 1)
    need = max(18, min_area * dens * 0.7)
    free = np.ones(n, bool); G = np.floor((p[:, :2] - p[:, :2].min(0)) / 0.5).astype(int); W = G.max(0) + 3
    def connected(mask, seed):
        im = np.zeros(W, bool); im[G[mask, 0] + 1, G[mask, 1] + 1] = True
        L, _ = ndimage.label(im, np.ones((3, 3))); return mask & (L[G[:, 0] + 1, G[:, 1] + 1] == L[G[seed, 0] + 1, G[seed, 1] + 1])
    for _ in range(max_planes):
        S = np.flatnonzero(ok & free)
        if len(S) < need * 0.5: break
        S = S[np.argsort(res[S])]; S = np.concatenate([S[:len(S) // 2][rng.integers(0, max(len(S) // 2, 1), 20)], S[rng.integers(0, len(S), 14)]])
        best = None
        for s in S:
            pl = (a[s], b[s], c[s])
            for it in range(3):
                r = np.abs(p[:, 2] - pl[0] * p[:, 0] - pl[1] * p[:, 1] - pl[2])
                m1 = free & (r < tol) & ((np.hypot(a - pl[0], b - pl[1]) < 0.28) | ~ok)
                if not m1[s]: m1[s] = True
                m1 = connected(m1, s)
                if m1.sum() < 10: break
                pl = fit(p[m1])
            k2 = m1.sum()
            if best is None or k2 > best[0]: best = (k2, pl, m1)
        if best[0] < need: break
        pl, m1 = best[1], best[2]
        r = np.abs(p[:, 2] - pl[0] * p[:, 0] - pl[1] * p[:, 1] - pl[2])
        lab[m1] = len(P); free[m1] = False; P.append(pl)
    return P, lab

def regular(P, lab, p):
    """Square each plane to the axes, level what's nearly level, and join planes that are one plane."""
    out = []
    for i, (a, b, c) in enumerate(P):
        q = p[lab == i]; m = q.mean(0); s = math.hypot(a, b)
        ext = np.ptp(q[:, 0]) * abs(a) + np.ptp(q[:, 1]) * abs(b)
        if s < 0.075 and ext < 0.35: a = b = 0.0
        else:
            if abs(a) < 0.22 * s: a = 0.0; b = np.polyfit(q[:, 1], q[:, 2], 1)[0]
            elif abs(b) < 0.22 * s: b = 0.0; a = np.polyfit(q[:, 0], q[:, 2], 1)[0]
        out.append([a, b, float(np.median(q[:, 2] - a * q[:, 0] - b * q[:, 1])), int((lab == i).sum())])
    # facing slopes of nearly one pitch get one pitch
    for k in (0, 1):
        I = [i for i, o in enumerate(out) if abs(o[k]) > 0.075 and abs(o[1 - k]) < 1e-9]
        done = set()
        for i in sorted(I, key=lambda i: -out[i][3]):
            if i in done: continue
            g = [j for j in I if j not in done and abs(abs(out[j][k]) - abs(out[i][k])) < 0.07]
            w = sum(abs(out[j][k]) * out[j][3] for j in g) / sum(out[j][3] for j in g)
            for j in g:
                out[j][k] = math.copysign(w, out[j][k]); q = p[lab == j]
                out[j][2] = float(np.median(q[:, 2] - out[j][0] * q[:, 0] - out[j][1] * q[:, 1])); done.add(j)
    # join
    order = sorted(range(len(out)), key=lambda i: -out[i][3]); rep = {}
    new = []
    for i in order:
        a, b, c, n = out[i]; m = p[lab == i].mean(0)
        for j, (a2, b2, c2, n2) in enumerate(new):
            if math.hypot(a - a2, b - b2) < 0.05 and abs((a - a2) * m[0] + (b - b2) * m[1] + c - c2) < 0.16: rep[i] = j; break
        else: rep[i] = len(new); new.append([a, b, c, n])
    lab2 = np.array([rep.get(l, -1) if l >= 0 else -1 for l in lab]) if len(lab) else lab
    return np.array([x[:3] for x in new]).reshape(-1, 3), lab2

def small_slopes(P, lab, p, F):
    """Slopes too small to find on their own (a hip end beside a dormer, a dormer's cheeks): a roof's slopes mostly share a
    pitch, so look among the points no plane took for the pitches already found, facing each of the four ways."""
    lab = lab.copy(); P = [tuple(q) for q in P]; pit = []
    for i in sorted(range(len(P)), key=lambda i: -(lab == i).sum()):
        s = math.hypot(P[i][0], P[i][1])
        if s > 0.25 and s < 1.6 and (P[i][0] == 0 or P[i][1] == 0) and not any(abs(s - x) < 0.07 for x in pit): pit.append(s)
    pit = pit[:3]
    if not pit: return np.array(P), lab
    for _ in range(8):
        f = np.flatnonzero(lab < 0)
        if len(f) < 8: break
        q = p[f]; best = None
        for s in pit:
            for a, b in ((s, 0.0), (-s, 0.0), (0.0, s), (0.0, -s)):
                c = q[:, 2] - a * q[:, 0] - b * q[:, 1]; o = np.sort(c); k = np.searchsorted(o, o + 0.24, "right") - np.arange(len(o)); j = k.argmax()
                if best is None or k[j] > best[0]: best = (k[j], a, b, o[j] + 0.12)
        n, a, b, c = best
        if n < 9: break
        m = np.abs(q[:, 2] - a * q[:, 0] - b * q[:, 1] - c) < 0.14; g = q[m]
        # they have to sit together: keep the clumps, drop the strays
        G = np.floor((g[:, :2] - g[:, :2].min(0)) / 0.6).astype(int); W = G.max(0) + 3; im = np.zeros(W, int); np.add.at(im, (G[:, 0] + 1, G[:, 1] + 1), 1)
        L, nl = ndimage.label(im > 0, np.ones((3, 3))); lp = L[G[:, 0] + 1, G[:, 1] + 1]; cnt = np.bincount(lp, minlength=nl + 1); ok = cnt[lp] >= 6
        ii = f[m]
        if ok.sum() < 9: lab[ii] = -2; continue
        c = float(np.median(g[ok, 2] - a * g[ok, 0] - b * g[ok, 1])); lab[ii[ok]] = len(P); lab[ii[~ok]] = -2; P.append((a, b, c))
    lab[lab < 0] = -1; return np.array(P), lab

def label_grid(F, p, lab, R=0.25):
    x0, y0, x1, y1 = F.bounds; nx, ny = int(math.ceil((x1 - x0) / R)), int(math.ceil((y1 - y0) / R))
    X, Y = np.meshgrid(x0 + (np.arange(nx) + 0.5) * R, y0 + (np.arange(ny) + 0.5) * R)
    I = contains_xy(F, X, Y); L = np.full(X.shape, -1); m = lab >= 0
    if m.any() and I.any():
        d, k = cKDTree(p[m, :2]).query(np.column_stack([X[I], Y[I]]), k=min(5, m.sum())); k = k.reshape(I.sum(), -1); v = lab[m][k]
        L[I] = [np.bincount(r).argmax() for r in v]
        seen = d.reshape(I.sum(), -1)[:, 0]
    else: seen = np.zeros(I.sum()) + 9
    return X, Y, I, L, x0, y0, R, seen

def cut_lines(F, P, L, I, x0, y0, R):
    """Where the pieces' edges run: ridges, hips and valleys where planes meet; steps, square to the building, where they don't."""
    big = 200.0; lines = []; ny, nx = L.shape
    vx = sorted({round(c[0], 3) for c in F.exterior.coords}); vy = sorted({round(c[1], 3) for c in F.exterior.coords})
    snap = lambda v, S, t=0.45: min(S, key=lambda s: abs(s - v)) if S and min(abs(s - v) for s in S) < t else v
    pairs = defaultdict(lambda: ([], []))
    A, B = L[:, :-1], L[:, 1:]; jj, ii = np.nonzero((A != B) & (A >= 0) & (B >= 0))
    for j, i in zip(jj, ii): pairs[tuple(sorted((A[j, i], B[j, i])))][0].append((x0 + (i + 1) * R, y0 + (j + 0.5) * R))
    A, B = L[:-1], L[1:]; jj, ii = np.nonzero((A != B) & (A >= 0) & (B >= 0))
    for j, i in zip(jj, ii): pairs[tuple(sorted((A[j, i], B[j, i])))][1].append((x0 + (i + 0.5) * R, y0 + (j + 1) * R))
    steps = [[], []]
    for (i, j), (V, H) in pairs.items():
        E = np.array(V + H)
        if len(E) < 4: continue
        da, db, dc = P[i] - P[j]; g = math.hypot(da, db)
        dz = np.abs(da * E[:, 0] + db * E[:, 1] + dc)
        meet = g > 0.12 and (np.median(dz) / g < 0.9)
        near = (dz / max(g, 1e-6)) < 0.9
        if meet and near.sum() >= 4:
            n = np.array([da, db]) / g; o = -dc / g * n; t = np.array([-n[1], n[0]])
            s = (E[near] - o) @ t
            lines.append((LineString([o + t * (s.min() - 60), o + t * (s.max() + 60)]), s.max() - s.min()))
        if not meet or (~near).sum() >= 6:
            keep = set(map(tuple, E[~near])) if meet else None
            for k, T in ((0, V), (1, H)):
                T = [e for e in T if keep is None or e in keep]
                if len(T) >= 4: steps[k] += [e[k] for e in T]
    for k, S in ((0, vx), (1, vy)):
        if not steps[k]: continue
        v = np.sort(np.array(steps[k])); used = np.zeros(len(v), bool)
        while (~used).sum() >= 4:
            w = v[~used]; c = np.array([((w > x - 0.4) & (w < x + 0.4)).sum() for x in w]); b = c.argmax()
            if c[b] < 4: break
            m = (v > w[b] - 0.4) & (v < w[b] + 0.4) & ~used; x = snap(float(np.median(v[m])), S); used |= (v > x - 0.6) & (v < x + 0.6); used |= m
            lines.append((LineString([(x, -big), (x, big)]) if k == 0 else LineString([(-big, x), (big, x)]), int(c[b]) * R))
    return lines

def pieces(F, P, lines, p, lab, grid):
    X, Y, I, L, x0, y0, R, seen = grid
    lines = sorted(lines, key=lambda l: -l[1])[:34]
    net = unary_union([F.boundary] + [l.intersection(F.buffer(0.01)) for l, _ in lines])
    cells = [c for c in polygonize(net) if c.area > 1e-4 and F.buffer(0.02).contains(c.representative_point())]
    if not cells: return [], P
    np_ = len(P); got = []; flats = []; tr = cKDTree(p[:, :2]); seenz = {}
    gx, gy, gl_ = X[I], Y[I], L[I]
    def rng_(x, y):                          # the lowest and highest roof the laser saw close to this corner
        key = (round(x, 2), round(y, 2))
        if key not in seenz:
            k = tr.query_ball_point([x, y], 1.2)
            if len(k) < 3: k = tr.query([x, y], k=min(4, len(p)))[1]
            zz = p[k, 2]; seenz[key] = (zz.min(), zz.max())
        return seenz[key]
    def over(g, Q):                          # how far each plane in Q stands off it, at the worst corner of g
        xy = np.array(g.exterior.coords)[:-1]; B = np.array([rng_(*c) for c in xy]); zz = xy @ Q[:, :2].T + Q[:, 2]
        return np.maximum(np.maximum(zz - B[:, 1:] - 0.3, B[:, :1] - 0.3 - zz), 0).max(0)
    for c in cells:
        bx = c.bounds; m = (p[:, 0] >= bx[0]) & (p[:, 0] <= bx[2]) & (p[:, 1] >= bx[1]) & (p[:, 1] <= bx[3])
        q = p[m]; q = q[contains_xy(c, q[:, 0], q[:, 1])] if len(q) else q
        m2 = (gx >= bx[0]) & (gx <= bx[2]) & (gy >= bx[1]) & (gy <= bx[3]); m2[m2] = contains_xy(c, gx[m2], gy[m2]); votes = np.bincount(gl_[m2][gl_[m2] >= 0], minlength=np_)
        cost = np.zeros(np_)
        if len(q) >= 3:
            r = np.abs(q[:, 2][:, None] - (q[:, :2] @ P[:, :2].T + P[:, 2])); cost = np.minimum(r, 0.6).mean(0)
        else: cost = 0.6 * (1 - votes / max(votes.sum(), 1))
        ov = over(c, P)
        if ov.min() > 0.7 and c.area > 0.8:     # no plane found belongs here: a flat piece at the height the laser saw
            zf = float(np.median(q[:, 2])) if len(q) >= 3 else float(np.median(p[tr.query(np.array(c.representative_point().coords[0]), k=min(5, len(p)))[1], 2]))
            flats.append((len(got), zf))
        got.append([c, cost + 0.05 * (1 - votes / max(votes.sum(), 1)), len(q), np.minimum(ov, 4) * 1.6])
    if flats:
        P = np.vstack([P, [(0.0, 0.0, z) for _, z in flats]]); n2 = len(P)
        for i, g in enumerate(got):
            x = np.full(len(flats), 0.7); y = np.full(len(flats), 6.4)
            for j, (ii, zf) in enumerate(flats):
                if ii == i: x[j] = 0.1; y[j] = 0.0
            g[1] = np.concatenate([g[1], x]); g[3] = np.concatenate([g[3], y])
        np_ = n2
    lab_ = np.array([(g[1] * g[0].area + g[3]).argmin() for g in got]); area = np.array([g[0].area for g in got])
    # neighbours that share an edge
    from shapely import STRtree
    T = STRtree([g[0] for g in got]); N = defaultdict(dict)
    for i, g in enumerate(got):
        for j in T.query(g[0].buffer(0.01)):
            if j > i:
                s = g[0].boundary.intersection(got[j][0].boundary).length
                if s > 0.02: N[i][j] = N[j][i] = s
    for _ in range(8):                       # a little smoothing: an edge between two planes costs, in proportion to its length
        ch = 0
        for i in np.argsort(area):
            e = got[i][1] * area[i] + got[i][3]
            for j, s in N[i].items(): e = e + 0.10 * s * (np.arange(np_) != lab_[j])
            k = e.argmin()
            if k != lab_[i]: lab_[i] = k; ch += 1
        if not ch: break
    out = []
    for k in range(np_):
        g = unary_union([got[i][0].buffer(1e-4, join_style=2) for i in range(len(got)) if lab_[i] == k])
        for q in getattr(g, "geoms", [g]):
            if q.area > 0.02: out.append([q, k])
    # slivers go to the neighbour they share most edge with
    out.sort(key=lambda o: o[0].area)
    i = 0
    while i < len(out) and len(out) > 1:
        q, k = out[i]
        if q.area < 0.9 or q.buffer(-0.28).is_empty:
            ov = over(q, P); s = [((a_ := q.buffer(0.01).intersection(o[0]).area) and a_ / (0.15 + ov[o[1]]), j) for j, o in enumerate(out) if j != i]; b = max(s)
            if b[0] > 0: out[b[1]][0] = unary_union([out[b[1]][0], q.buffer(1e-3, join_style=2)]); out.pop(i); out.sort(key=lambda o: o[0].area); i = 0; continue
        i += 1
    # the same plane in one piece again
    res = []
    for k in {k for _, k in out}:
        g = unary_union([q.buffer(2e-3, join_style=2) for q, kk in out if kk == k]).buffer(-2e-3, join_style=2)
        for q in getattr(g, "geoms", [g]):
            q = q.simplify(0.05)
            if q.geom_type == "Polygon" and q.area > 0.3: res.append((q, k))
    return res, P

def chimneys(r, q, g, o, Rm):
    """Small stacks standing 0.5 to 4 m over the roof, on their own (a crown over the roof is many, so it isn't one)."""
    uv = (q[:, :2] - o) @ Rm.T; z = q[:, 2] - g; up = np.zeros(len(q))
    for g_, pl in r["faces"]:
        m = contains_xy(g_, uv[:, 0], uv[:, 1]); up[m] = z[m] - (uv[m] @ pl[:2] + pl[2])
    hi = (up > 0.45) & (up < 6)
    if hi.sum() < 3: return []
    G = np.floor((uv - uv.min(0)) / 0.4).astype(int); W = G.max(0) + 3; im = np.zeros(W, int); np.add.at(im, (G[hi, 0] + 1, G[hi, 1] + 1), 1)
    L, n = ndimage.label(im > 0, np.ones((3, 3))); lp = L[G[:, 0] + 1, G[:, 1] + 1]; out = []
    dist = cKDTree(uv[hi])
    for k in range(1, n + 1):
        m = hi & (lp == k); c = (L == k).sum()
        if m.sum() < 4 or c > 14: continue
        w = np.ptp(uv[m], axis=0); top = np.percentile(up[m], 90); ctr = uv[m].mean(0)
        if max(w) > 2.6 or top < 0.6 or top > 4: continue
        around = len(dist.query_ball_point(ctr, 3.2)) - m.sum()
        if around > 0.5 * m.sum() + 3: continue
        if r["Fu"].exterior.distance(Point(ctr)) > 0.2 and not r["Fu"].contains(Point(ctr)): continue
        out.append([float(ctr[0]), float(ctr[1]), float(np.clip(w[0], 0.6, 1.8)), float(np.clip(w[1], 0.6, 1.8)), float(np.percentile(z[m], 92)), int(m.sum())])
    return sorted(out, key=lambda c: -c[5])[:5]

def build(u, a, tree, seed=0):
    F = Polygon(u["poly"]).buffer(0)
    if F.geom_type != "Polygon": F = max(F.geoms, key=lambda g: g.area)
    F = Polygon(F.exterior).simplify(0.03); x0, y0, x1, y1 = F.bounds
    idx = np.array(tree.query_ball_point([(x0 + x1) / 2, (y0 + y1) / 2], math.hypot(x1 - x0, y1 - y0) / 2 + 4.2))
    r = {"poly": F, "faces": [], "why": None}
    if len(idx) < 30: r["why"] = "no lidar"; return r
    q = a[idx]; g = q[q[:, 3] == 2]; near = contains_xy(F.buffer(4), g[:, 0], g[:, 1]) if len(g) else []
    if len(g) == 0 or not np.any(near): r["why"] = "no ground"; return r
    g = float(np.median(g[near][:, 2])); r["ground"] = g
    zz = q[:, 2] - g; S = q[(zz > 2.2) & (q[:, 4] == q[:, 5]) & (q[:, 3] != 2)][:, :2]; Lw = q[zz < 1.0][:, :2]; r["shift"] = (0.0, 0.0)
    if len(S) > 40:
        S = S[:: len(S) // 2500 + 1]; ks = len(S); Lw = Lw[:: len(Lw) // 2500 + 1] if len(Lw) else Lw
        wS = F.area / max(contains_xy(F, S[:, 0], S[:, 1]).mean(), .05) / ks
        def score(dx, dy):
            v = contains_xy(F, S[:, 0] + dx, S[:, 1] + dy).sum() - (contains_xy(F, Lw[:, 0] + dx, Lw[:, 1] + dy).sum() if len(Lw) else 0)
            return v - 0.004 * ks * math.hypot(dx, dy)          # a shift has to earn itself
        best = max(((score(i * .5, j * .5), i * .5, j * .5) for i in range(-3, 4) for j in range(-3, 4)))
        best = max(((score(best[1] + i * .2, best[2] + j * .2), best[1] + i * .2, best[2] + j * .2) for i in range(-1, 2) for j in range(-1, 2)))
        if best[0] > score(0, 0) + 0.01 * ks: r["shift"] = (round(best[1], 2), round(best[2], 2)); q = q.copy(); q[:, 0] += best[1]; q[:, 1] += best[2]
    ins = contains_xy(F.buffer(0.05), q[:, 0], q[:, 1]); q = q[ins]; allp = q; low = q[(q[:, 2] - g) < 1.2]
    q = q[q[:, 3] != 2]
    z = q[:, 2] - g; last = q[:, 4] == q[:, 5]; q = q[last & (z > 1.9)]
    r["cover"] = len(np.unique(np.floor(q[:, :2] / 0.5), axis=0)) * 0.25 / F.area if len(q) else 0
    if len(q) < 25: r["why"] = "nothing standing" if F.area > 40 else "small"; return r
    th = main_axis(F); c, s = math.cos(th), math.sin(th); o = np.array(F.centroid.coords[0])
    Rm = np.array([[c, s], [-s, c]]); uv = (q[:, :2] - o) @ Rm.T; p = np.column_stack([uv, q[:, 2] - g]).astype(float)
    Fu = Polygon((np.array(F.exterior.coords) - o) @ Rm.T)
    rng = np.random.default_rng(seed)
    P, lab = planes_in(p, rng)
    if not P: r["why"] = "no planes"; r["pts"] = p; return r
    P, lab = regular(P, lab, p); P, lab = small_slopes(P, lab, p, Fu)
    grid = label_grid(Fu, p, lab); X, Y, I, L, gx0, gy0, R, seen = grid
    r["seen"] = float((seen < 0.8).mean())
    lowuv = (low[:, :2] - o) @ Rm.T
    f = pieces(Fu, P, cut_lines(Fu, P, L, I, gx0, gy0, R), p, lab, grid) if len(P) > 1 else [(Fu, 0)]
    f, P = f if isinstance(f, tuple) else (f, P)
    r.update(th=th, o=o, Fu=Fu, P=P, p=p, lab=lab, faces=[(g_, P[k]) for g_, k in f])
    # a piece the laser went through to the ground, all over it, isn't built
    keep = []
    for g_, pl in r["faces"]:
        nl = contains_xy(g_, lowuv[:, 0], lowuv[:, 1]).sum() if len(lowuv) else 0; nh = contains_xy(g_, p[:, 0], p[:, 1]).sum()
        if not (nl > 4 * max(nh, 1) and nl > 5 * g_.area): keep.append((g_, pl))
    r["open"] = round(sum(g_.area for g_, _ in r["faces"]) - sum(g_.area for g_, _ in keep), 1)
    if keep: r["faces"] = keep
    r["chimneys"] = chimneys(r, allp, g, o, Rm)
    # how well it fits: the share of roof points within 0.25 m of the model
    hit = np.zeros(len(p), bool); inn = np.zeros(len(p), bool)
    for g_, pl in r["faces"]:
        m = contains_xy(g_, p[:, 0], p[:, 1]); inn |= m; hit[m] |= np.abs(p[m, 2] - (p[m, :2] @ pl[:2] + pl[2])) < 0.25
    r["fit"] = float(hit.sum() / max(inn.sum(), 1)); return r

def draw(rs, name, cols=8, size=2.6):
    import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
    n = len(rs); rows = (n + cols - 1) // cols; fig, ax = plt.subplots(rows, cols, figsize=(cols * size, rows * size)); ax = np.array(ax).ravel()
    for A in ax: A.axis("off")
    for A, (k, r, t) in zip(ax, rs):
        A.set_aspect("equal")
        if "p" in r: A.scatter(r["p"][:, 0], r["p"][:, 1], c=r["p"][:, 2], s=.5, cmap="viridis")
        for g_, pl in r["faces"]:
            x, y = g_.exterior.xy; A.plot(x, y, "r-", lw=1)
            c = g_.representative_point(); s = math.hypot(*pl[:2])
            if s > .05: d = np.array(pl[:2]) / s; A.annotate("", xy=(c.x - d[0] * .9, c.y - d[1] * .9), xytext=(c.x, c.y), arrowprops=dict(arrowstyle="->", lw=.8))
        for c in r.get("chimneys", []): A.plot(c[0], c[1], "ks", ms=4, mfc="w")
        A.set_title(f"{k} {t[:20]}\nfit {r.get('fit',0):.2f} seen {r.get('seen',0):.2f} n{len(r['faces'])} {r['why'] or ''}", fontsize=7)
    plt.tight_layout(); plt.savefig(name, dpi=75); plt.close()

if __name__ == "__main__":
    import pickle, multiprocessing as mp
    a = np.load("near.npy"); U = json.load(open("union.json")); tree = cKDTree(a[:, :2])
    def one(k):
        try: r = build(U[k], a, tree)
        except Exception as e: r = {"poly": Polygon(U[k]["poly"]), "faces": [], "why": "error " + repr(e)[:80]}
        if "p" in r and len(r["p"]) > 4000: r["p"] = r["p"][:: len(r["p"]) // 4000 + 1]
        r.pop("lab", None); return k, r
    K = range(len(U)) if len(sys.argv) < 3 else [int(x) for x in sys.argv[2].split(",")]
    t0 = time.time()
    with mp.get_context("fork").Pool(4) as pool: R = dict(pool.imap_unordered(one, K, chunksize=8))
    pickle.dump(R, open(sys.argv[1], "wb")); print(len(R), round(time.time() - t0), "s")
    w = Counter(r["why"] or "ok" for r in R.values()); print(w)
