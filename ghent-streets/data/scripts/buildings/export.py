"""Records -> the compact JSON both models draw from. Lengths in cm from each building's own origin; heights in cm above its ground."""
import json, math, pickle, sys, re, corrections
from shapely.geometry import Point
from shapely.prepared import prep
import multiprocessing as mp
from facade import h01, dot, runs, Z
BR = ["#8f4a38", "#9c5540", "#7d4334", "#a8674e", "#b98a68"]; PT = ["#e9e4d8", "#d9cfbb", "#c9cfc9", "#b9c0c4", "#e4d9b8", "#a9b3a0"]; RF = ["#5f6164", "#6d6a66", "#57524e", "#7a746c"]
hexok = lambda c: isinstance(c, str) and re.fullmatch(r"#[0-9a-fA-F]{6}", c)
WALLK = {"brick": 0, "painted-brick": 1, "siding": 2, "shingle": 3, "stucco": 4, "stone": 5, "block": 5, "panel": 4}
KIND = {"window": 0, "small": 1, "arched": 2, "door": 3, "sidelit": 4, "double": 5, "shop": 6, "garage": 7, "void": 8}
def pack(r, extra=None):
    rd = r["rd"] or {}; key = r["parcel"] or f"b{r['i']}"; c, s = math.cos(r["th"]), math.sin(r["th"]); I = lambda v: int(round(v * 100))
    xy = lambda p: [I(c * p[0] - s * p[1]), I(s * p[0] + c * p[1])]; dirn = lambda n: round(math.degrees(math.atan2(s * n[0] + c * n[1], c * n[0] - s * n[1])) * 10) / 10
    brick = h01(key, "wall") < (.62 if r["kind"] == "house" else .9); g1 = rd.get("m1") or ("brick" if brick else "siding"); c1 = rd.get("c1") if hexok(rd.get("c1")) else (BR if g1 == "brick" else PT)[int(h01(key, "c1") * (5 if g1 == "brick" else 6))]
    g2 = rd.get("m2") or g1; c2 = rd.get("c2") if hexok(rd.get("c2")) else c1 if g2 == g1 else (BR if g2 == "brick" else PT)[int(h01(key, "c2") * 5)]
    trim = rd.get("trim") if hexok(rd.get("trim")) else "#ece8de"; rc = rd.get("rc") if hexok(rd.get("rc")) else RF[int(h01(key, "rc") * 4)]; door = rd.get("door") if hexok(rd.get("door")) else ["#3b2c22", "#6d2a24", "#23303a", "#2f4436"][int(h01(key, "dr") * 4)]
    split = r["base"] + r["fh"] - .12 if (g2, c2) != (g1, c1) and r["fl"] > 1 else None
    out = {"i": r["i"], "o": [round(r["o"][0], 2), round(r["o"][1], 2)], "k": {"house": 0, "apartment": 1, "shop": 2, "other": 3, "garage": 4}[r["kind"]], "m": (1 if r["meas"] else 0) | (2 if r["rd"] else 0), "b": I(r["base"]), "fh": I(r["fh"]), "fl": r["fl"], "H": I(r["H"]), "n": dirn(r["n"]),
           "c": [c1, c2, trim, rc, door, rd.get("shut") if hexok(rd.get("shut")) else 0, rd.get("awn") if hexok(rd.get("awn")) else 0], "g": [WALLK.get(g1, 4), WALLK.get(g2, 4)]}
    if split: out["sp"] = I(split)
    if r["parcel"]: out["p"] = r["parcel"]
    F, E = [], []; KF = {"roof": 0, "porch": 1, "dorm": 2, "flat": 3, "soffit": 4}; fs = [(g, pl, k) for g, pl, k in r["faces"] if g.geom_type == "Polygon" and g.area > .12]
    near = [prep(g.buffer(.03)) for g, _, _ in fs]; bx = [g.bounds for g, _, _ in fs]
    for i, (g, pl, k) in enumerate(fs):
        ring = list(g.exterior.coords)[:-1]; ring = ring if g.exterior.is_ccw else ring[::-1]
        F.append([KF[k], [v for p in ring for v in (*xy(p), I(Z(pl, *p)))]])
        if k == "soffit": continue
        for a, b in zip(ring, ring[1:] + ring[:1]):
            L = math.dist(a, b)
            if L < .12: continue
            nn = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L); m = ((a[0] + b[0]) / 2 + nn[0] * .07, (a[1] + b[1]) / 2 + nn[1] * .07); z = Z(pl, *m); pt = Point(m)
            nx = max((Z(p2, *m) for j, (g2, p2, k2) in enumerate(fs) if j != i and k2 != "soffit" and bx[j][0] - .03 <= m[0] <= bx[j][2] + .03 and bx[j][1] - .03 <= m[1] <= bx[j][3] + .03 and near[j].contains(pt)), default=-99)      # the roof just past this edge
            if nx > z - .06: continue
            E.append([*xy(a), I(Z(pl, *a)), *xy(b), I(Z(pl, *b)), 2 if nx > z - .75 else 1 if k == "flat" else 0])
    out["F"], out["E"] = F, E; W = []
    for q in runs([w for w in r["walls"]]):                       # neighbours in one plane, joined where top and foot run on
        cur = None
        for a, b, w in q["s"]:
            fwd = dot(w["a"], q["t"]) <= dot(w["c"], q["t"]); p, e = (w["a"], w["c"]) if fwd else (w["c"], w["a"]); lo, hi = (w["lo"], w["hi"]) if fwd else (w["lo"][::-1], w["hi"][::-1])
            if cur and cur["bay"] == bool(w.get("bay")) and abs(cur["t1"] - a) < .03:
                sl = lambda h, d: (h[1] - h[0]) / max(d, .01)
                if abs(cur["lo"][1] - lo[0]) < .04 and abs(cur["hi"][1] - hi[0]) < .04 and abs(sl(cur["lo"], cur["t1"] - cur["t0"]) - sl(lo, b - a)) < .03 and abs(sl(cur["hi"], cur["t1"] - cur["t0"]) - sl(hi, b - a)) < .03: cur.update(e=e, t1=b, lo=[cur["lo"][0], lo[1]], hi=[cur["hi"][0], hi[1]]); continue
            if cur: W.append(cur)
            cur = {"p": p, "e": e, "t0": a, "t1": b, "lo": list(lo), "hi": list(hi), "bay": bool(w.get("bay")), "party": w["party"]}
        if cur: W.append(cur)
    # t runs so that (p -> e) has its outward normal on the left; the renderer relies on it
    out["W"] = [[*xy(w["p"]), *xy(w["e"]), *map(I, w["lo"]), *map(I, w["hi"]), 1 if w["bay"] else 0] for w in W]
    if r["steps_in"]: out["J"] = [[*xy(a), *xy(b), *map(I, l), *map(I, h)] for a, b, l, h in r["steps_in"]]
    tight = lambda o: any(q is not o and abs(q["z"] - o["z"]) < 1.2 and dot(q["n"], o["n"]) > .97 and math.dist(q["p"], o["p"]) < (q["w"] + o["w"]) / 2 + .95 for q in r["openings"])       # no room for shutters
    out["O"] = [[*xy(o["p"]), dirn(o["n"]), I(o["z"]), I(o["w"]), I(o["h"]), KIND[o["k"]], (1 if o["front"] else 0) | (2 if o["d"] else 0) | (4 if rd.get("shut") and o["front"] and o["k"] == "window" and tight(o) else 0)] for o in r["openings"]]
    rz = lambda q: max((Z(pl, *q[:2]) for g, pl, k in fs if g.buffer(.2).contains(Point(q[:2]))), default=0)
    r["chim"] = [q for q in r["chim"] if rz(q) > .62 * r["H"] and q[4] - rz(q) < 3.2][:4]           # a branch over a porch isn't a chimney
    if r["chim"]: out["C"] = [[*xy(q[:2]), I(min(max(q[2] - .3, .5), 1.1)), I(min(max(q[3] - .3, .5), 1.1)), I(q[4])] for q in r["chim"]]; out["a"] = round(math.degrees(r["th"]), 1)
    if r["porch"]:
        out["P"] = [{"u": [v for p in list(q["U"].exterior.coords)[:-1] for v in xy(p)], "l": q["lv"], "s": q["style"], "r": q["rail"], "c": [[*xy(p), I(z)] for p, z in zip(q["cols"], q["top"])], "x": [[*xy(a), *xy(b)] for a, b, _ in q["rails"]], "e": [[*xy(a), *xy(b)] for a, b, _ in q["skirt"]], "w": int(q["under"]), **({"g": 1} if q.get("giant") else {}), **({"h": 1} if q.get("piers") else {})} for q in r["porch"]]
    if r.get("ground") is not None: g = r["ground"].exterior; out["G"] = [v for p in (list(g.coords)[:-1] if g.is_ccw else list(g.coords)[::-1][:-1]) for v in xy(p)]
    if r.get("steps"): q = r["steps"]; out["S"] = [*xy(q["p"]), dirn(q["n"]), I(q["w"]), q["ns"], I(q["land"])]
    if r["cornice"]: out["K"] = [[*xy(q["a"]), *xy(q["c"]), I(q["z"]), I(q["up"]), {"plain": 0, "eave": 0, "parapet": 1, "parapet-stepped": 2, "cornice": 3, "bracketed": 4, "brackets": 5}.get(q["k"], 0)] for q in r["cornice"]]
    return out
if __name__ == "__main__":
    D = pickle.load(open(sys.argv[1], "rb")); K = [int(x) for x in sys.argv[3].split(",")] if len(sys.argv) > 3 else list(D["rec"]); Q = [D["rec"][i] for i in K if i in D["rec"]]; B = mp.get_context("fork").Pool(4).map(pack, Q, chunksize=16); B = corrections.apply(B) if len(sys.argv) < 4 else B; t = json.dumps(B, separators=(",", ":")); open(sys.argv[2], "w").write(t)
    import gzip; print(len(B), "buildings", len(t) // 1024, "KB", len(gzip.compress(t.encode())) // 1024, "KB gz")
