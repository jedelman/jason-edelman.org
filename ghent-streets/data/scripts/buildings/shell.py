"""From measured roof faces to a building's shell: blocks, walls set in under the eaves, porch roofs run back to the wall.
Everything in the building's own (u, v) frame, metres above the ground beside it."""
import math, numpy as np
from shapely.geometry import Polygon, LineString, Point, MultiPolygon, box
from shapely.ops import unary_union
from shapely.strtree import STRtree

def polys(g): return [p for p in (g.geoms if hasattr(g, "geoms") else [g]) if p.geom_type == "Polygon" and p.area > 1e-3]
def lines(g):
    if g.is_empty: return []
    return [l for l in (g.geoms if hasattr(g, "geoms") else [g]) if l.geom_type == "LineString" and l.length > 0.02]
Z = lambda pl, x, y: pl[0] * x + pl[1] * y + pl[2]
def slope(pl): return math.hypot(pl[0], pl[1])

def noholes(g):
    """A face with a hole, cut through the hole so every piece is a plain ring."""
    if not g.interiors: return [g]
    c = Polygon(g.interiors[0]).centroid; x0, y0, x1, y1 = g.bounds; out = []
    for h in (box(x0 - 1, y0 - 1, c.x, y1 + 1), box(c.x, y0 - 1, x1 + 1, y1 + 1)):
        for p in polys(g.intersection(h)): out += noholes(p)
    return out

def edges(p):
    cs = list(p.exterior.coords); s = 1 if p.exterior.is_ccw else -1
    for a, c in zip(cs, cs[1:]):
        L = math.dist(a, c)
        if L > 0.02: yield a, c, L, (s * (c[1] - a[1]) / L, -s * (c[0] - a[0]) / L)      # the outward normal

def shell(faces, party=None, pitched_eave=0.36):
    party = [p.buffer(0) for p in party] if party else None
    """faces: [(polygon, (a, b, c))]. party: other buildings' footprints in this frame, or None."""
    F = [(q, tuple(map(float, pl))) for g, pl in faces for q in noholes(g.buffer(0)) if q.geom_type == "Polygon" and q.area > 0.15]
    n = len(F); par = list(range(n))
    def find(i):
        while par[i] != i: i = par[i]
        return i
    T = STRtree([f for f, _ in F]); steps = []
    for i in range(n):
        for j in T.query(F[i][0].buffer(0.02)):
            j = int(j)
            if j <= i: continue
            for l in lines(F[i][0].buffer(0.015).intersection(F[j][0].exterior)):
                if l.length < 0.25: continue
                a, c = l.coords[0], l.coords[-1]; d = [Z(F[i][1], *p) - Z(F[j][1], *p) for p in (a, c)]
                if max(map(abs, d)) < 0.32: par[find(i)] = find(j)
                if max(map(abs, d)) > 0.06: steps.append((i, j, a, c, d))
    roots = sorted({find(i) for i in range(n)}); B = []
    for r in roots:
        m = [i for i in range(n) if find(i) == r]; U = unary_union([F[i][0].buffer(0.012, join_style=2) for i in m]).buffer(-0.012, join_style=2)
        A = sum(F[i][0].area for i in m); zz = sum(Z(F[i][1], *F[i][0].centroid.coords[0]) * F[i][0].area for i in m) / A
        B.append({"m": m, "U": max(polys(U) or [F[m[0]][0]], key=lambda p: p.area), "A": A, "z": zz, "s": sum(slope(F[i][1]) * F[i][0].area for i in m) / A})
    out = {"faces": [], "walls": [], "blocks": B, "steps": []}
    P = unary_union([p.buffer(0.45) for p in party]) if party else None
    ext = [[] for _ in range(n)]; strips = []
    zat = lambda b, p: min(((F[i][0].distance(p), i) for i in b["m"]), default=(9, None))[1]
    for bi, b in enumerate(B):
        ov = 0.0 if b["s"] < 0.09 and b["A"] > 45 else 0.14 if b["A"] < 9 else pitched_eave if b["s"] >= 0.09 else 0.2
        b["ov"] = ov; strip = []
        if ov:
            for a, c, L, nn in edges(b["U"]):
                mid = Point((a[0] + c[0]) / 2 + nn[0] * 0.12, (a[1] + c[1]) / 2 + nn[1] * 0.12)
                hi = [o for oi, o in enumerate(B) if oi != bi and o["U"].buffer(0.05).contains(mid)]
                i = zat(b, mid); z = Z(F[i][1], mid.x, mid.y)
                if any(Z(F[zat(o, mid)][1], mid.x, mid.y) > z for o in hi): continue       # it runs up against a higher wall
                if P is not None and P.contains(mid): continue                                 # a party wall
                strip.append(Polygon([a, c, (c[0] - nn[0] * ov, c[1] - nn[1] * ov), (a[0] - nn[0] * ov, a[1] - nn[1] * ov)]))
        S = unary_union(strip) if strip else Polygon(); W = b["U"].difference(S.buffer(0.001)) if strip else b["U"]
        W = polys(W.buffer(-0.04, join_style=2).buffer(0.04, join_style=2)) or [b["U"]]
        W = [w for w in W if w.area > 0.12 * b["A"]] or [max(W, key=lambda p: p.area)]
        b["W"] = [Polygon(w.exterior).simplify(0.03) for w in W]; strips.append(S)
    # lower roofs run in under a higher block's eave, to its wall
    for bi, b in enumerate(B):
        if strips[bi].is_empty: continue
        for oi, o in enumerate(B):
            if oi == bi or o["U"].distance(b["U"]) > 0.05: continue
            for i in o["m"]:
                f, pl = F[i]; g = strips[bi].intersection(f.buffer(b["ov"] + 0.02, join_style=2))
                for q in polys(g):
                    c = q.centroid; k = zat(b, c)
                    if q.distance(f) < 0.05 and Z(pl, c.x, c.y) < Z(F[k][1], c.x, c.y) - 0.2: ext[i].append(q)
    G = []
    for i, (f, pl) in enumerate(F):
        g = f
        if ext[i]:
            u = unary_union([f.buffer(0.01, join_style=2)] + [e.buffer(0.01, join_style=2) for e in ext[i]]).buffer(-0.01, join_style=2); g = max(polys(u) or [f], key=lambda p: p.area)
            g = Polygon(g.exterior)
        G.append(g.simplify(0.02))
    of = {i: bi for bi, b in enumerate(B) for i in b["m"]}
    out["faces"] = [(G[i], F[i][1], of[i]) for i in range(n) if G[i].geom_type == "Polygon" and G[i].area > 0.1]
    # a lower block's own walls follow its extended roof
    for bi, b in enumerate(B):
        e = [q for i in b["m"] for q in ext[i]]
        if e: b["W"] = [Polygon(p.exterior).simplify(0.03) for p in polys(unary_union([w.buffer(0.01, join_style=2) for w in b["W"]] + [q.buffer(0.01, join_style=2) for q in e]).buffer(-0.01, join_style=2))]
    # the walls
    for bi, b in enumerate(B):
        for w in b["W"]:
            for a, c, L, nn in edges(w):
                d = ((c[0] - a[0]) / L, (c[1] - a[1]) / L); at = lambda t: (a[0] + d[0] * t, a[1] + d[1] * t)
                cut = {0.0, L}
                inn = LineString([(a[0] - nn[0] * .03, a[1] - nn[1] * .03), (c[0] - nn[0] * .03, c[1] - nn[1] * .03)])
                pro = LineString([(a[0] + nn[0] * .09, a[1] + nn[1] * .09), (c[0] + nn[0] * .09, c[1] + nn[1] * .09)])
                own = [i for i in b["m"] if F[i][0].distance(inn) < 0.4]; oth = [i for i in range(n) if of[i] != bi and G[i].distance(pro) < 0.02]
                for g, ln in [(F[i][0], inn) for i in own] + [(G[i], pro) for i in oth]:
                    for l in lines(ln.intersection(g)):
                        for p in (l.coords[0], l.coords[-1]):
                            t = (p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]
                            if 0.06 < t < L - 0.06: cut.add(round(t, 3))
                cut = sorted(cut); cut = [t for k, t in enumerate(cut) if k == 0 or t - cut[k - 1] > 0.05]; cut[-1] = L
                for t0, t1 in zip(cut, cut[1:]):
                    if t1 - t0 < 0.04: continue
                    tm = (t0 + t1) / 2; m = Point(at(tm)); mi = Point(m.x - nn[0] * .03, m.y - nn[1] * .03); mo = Point(m.x + nn[0] * .09, m.y + nn[1] * .09)
                    i = min(own or b["m"], key=lambda i: F[i][0].distance(mi)); hi = [Z(F[i][1], *at(t)) for t in (t0, t1)]
                    lo = [0.0, 0.0]; under = [j for j in oth if G[j].buffer(0.01).contains(mo)]
                    if under:
                        j = max(under, key=lambda j: Z(F[j][1], m.x, m.y)); lo = [Z(F[j][1], *at(t)) for t in (t0, t1)]
                    if max(hi[0] - lo[0], hi[1] - lo[1]) < 0.05: continue
                    out["walls"].append({"a": at(t0), "c": at(t1), "n": nn, "lo": [min(l, h) for l, h in zip(lo, hi)], "hi": hi, "b": bi,
                                         "outer": not under, "ub": of[j] if under else None, "party": bool(P is not None and P.contains(Point(m.x + nn[0] * .3, m.y + nn[1] * .3)))})
    # small steps inside a block, closed with a strip
    for i, j, a, c, d in steps:
        if of[i] == of[j]: out["steps"].append((a, c, [min(Z(F[i][1], *p), Z(F[j][1], *p)) for p in (a, c)], [max(Z(F[i][1], *p), Z(F[j][1], *p)) for p in (a, c)]))
    return out
