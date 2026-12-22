"""A building's front, laid onto its measured walls from the photo reading: doors, windows, bays, porches, cornices.
All in the building's (u, v) frame. Anything the photo doesn't show (sides, backs) is laid out plainly and marked drawn."""
import math, hashlib, re
from shapely.geometry import Polygon, LineString, Point
from shapely.ops import unary_union
from shell import shell, Z, slope, polys, edges

WT = {"s": 1, "r": 1, "p": 1.55, "t": 2.1, "b": 2.3, "w": 1.6, "v": .7, "D": 1.25, "Ds": 1.9, "DD": 1.6, "B": 1.1, "G": 2.6, "S": 2.6, "-": 1, "?": 1}
NOTE = {"stacks": r"both ends|each end|both outer ends|two (separate |projecting )?(\S+ )?(porch|balcony) stacks|two stacks|stacks? of (porch|recessed|balcon)|stacked porches either side|porches at both",
        "giant": r"giant|two-?stor(e?)y(-high)? (white )?(col|port)|two-storey portico", "turret": r"turret|(round|octagonal|polygonal)[^;,]{0,24} tower", "deck": r"parking (structure|deck|garage)",
        "recess": r"recess(ed)?[^;,]{0,30}(balcon|porch)|balcon[^;,]{0,25} recess", "piers": r"over (a )?brick[ -]pier|brick piers? below|over brick piers"}
def notes(rd):
    """What the readers wrote beside the schema: porch stacks at both ends, giant columns, turrets, parking decks."""
    x = str(rd.get("x") or "").lower(); return {k for k, p in NOTE.items() if re.search(p, x)}
def h01(*k): return int(hashlib.md5("|".join(map(str, k)).encode()).hexdigest()[:8], 16) / 0xffffffff
dot = lambda a, b: a[0] * b[0] + a[1] * b[1]

def runs(walls):
    """Walls in one plane, end to end, as one run to lay openings on."""
    left = list(range(len(walls))); out = []
    while left:
        i = left.pop(0); r = [i]; grew = True
        while grew:
            grew = False
            for j in left:
                w = walls[j]
                if dot(w["n"], walls[i]["n"]) < .999 or w["party"] != walls[i]["party"]: continue
                if abs(dot(w["a"], w["n"]) - dot(walls[i]["a"], walls[i]["n"])) > .06: continue
                if any(min(math.dist(w["a"], walls[k]["c"]), math.dist(w["c"], walls[k]["a"])) < .1 for k in r): r.append(j); left.remove(j); grew = True; break
        n = walls[i]["n"]; t = (-n[1], n[0]); s = [(min(dot(walls[k]["a"], t), dot(walls[k]["c"], t)), max(dot(walls[k]["a"], t), dot(walls[k]["c"], t)), walls[k]) for k in r]; s.sort(key=lambda q: q[0])
        out.append({"n": n, "t": t, "q": dot(walls[i]["a"], n), "s": s, "t0": s[0][0], "t1": s[-1][1], "party": walls[i]["party"], "b": walls[i]["b"]})
    return out

def room(run, lo, hi):
    """The lowest wall top and highest wall foot over [lo, hi] along a run."""
    top, foot = 99, 0
    for a, b, w in run["s"]:
        if b < lo + .02 or a > hi - .02: continue
        ta, tc = dot(w["a"], run["t"]), dot(w["c"], run["t"])
        for x in (max(lo, a), min(hi, b)):
            k = 0 if abs(tc - ta) < 1e-6 else (x - ta) / (tc - ta); top = min(top, w["hi"][0] + (w["hi"][1] - w["hi"][0]) * k); foot = max(foot, w["lo"][0] + (w["lo"][1] - w["lo"][0]) * k)
    return top, foot

def at(n, t, q, x): return (n[0] * q + t[0] * x, n[1] * q + t[1] * x)
def quad(a, c, n, lo, hi, **k): return {"a": a, "c": c, "n": n, "lo": [lo, lo], "hi": [hi, hi], "outer": True, "ub": None, "party": False, **k}

def facade(faces, chims, front_n, rd, meta, others=None, side_n=None):
    """front_n: unit vector to the street. rd: the photo reading or None. meta: key, kind (house|apartment|shop|other), floors."""
    S = shell(faces, others); B, W = S["blocks"], S["walls"]; key = meta["key"]; drawn = set() if rd else {"front"}; rd = dict(rd or {}); N = notes(rd); church = rd.get("form") == "church" or bool(meta.get("church"))
    axes = sorted(((sum(math.dist(w["a"], w["c"]) for w in W if dot(w["n"], n) > .97), n) for n in {tuple(round(x, 2) for x in w["n"]) for w in W}), reverse=True)
    n = max(axes[:8] or [(1, front_n)], key=lambda a: dot(a[1], front_n) * (1 if a[0] > 2 else .6))[1]; L = math.hypot(*n); n = (n[0] / L, n[1] / L); t = (-n[1], n[0])
    if dot(n, front_n) < .5: n = front_n; t = (-n[1], n[0])
    for w in W: w["party"] = w["party"] and dot(w["n"], n) < .9              # a street front is nobody's shared wall
    kind = meta["kind"]; house = kind == "house"; out = {"n": n, "openings": [], "porch": [], "cornice": [], "faces": [], "drawn": drawn}
    tall = max(b["z"] for b in B); low = min(4.9, .75 * tall); low = max(low, min(.62 * tall, 1 + 2.5 * int(rd["fl"]))) if (rd.get("fl") or 0) > 1 else low      # a porch roof peaks near 5 m: too low to be a two-floor house
    mains = [i for i, b in enumerate(B) if b["z"] > low and b["A"] > 9] or [max(range(len(B)), key=lambda i: B[i]["A"])]
    if rd.get("porch") in ("part-l", "part-c", "part-r", "full", "wrap-l", "wrap-r") and not rd.get("enc") and (int(rd.get("plv") or 1) > 1 or "giant" in N) and len(mains) > 1 and "recess" not in N:
        big = max(mains, key=lambda i: B[i]["A"]); qb = max(dot(p, n) for p in B[big]["U"].exterior.coords); qs = lambda i: [dot(p, n) for p in B[i]["U"].exterior.coords]      # a tall porch's own roof isn't the house
        mains = [i for i in mains if i == big or not (B[i]["A"] < .3 * B[big]["A"] and max(qs(i)) > qb + .5 and min(qs(i)) > qb - 1.2)]
    fq = lambda w: dot(w["a"], n)
    FW = [w for w in W if w["b"] in mains and dot(w["n"], n) > .8 and math.dist(w["a"], w["c"]) > .5]
    if not FW: FW = [w for w in W if dot(w["n"], n) > .8] or W[:1]
    qf = max(fq(w) for w in FW if math.dist(w["a"], w["c"]) > min(1.2, .6 * max(math.dist(x["a"], x["c"]) for x in FW))); FW = [w for w in FW if fq(w) > qf - 5.5]
    T = [dot(p, t) for w in FW for p in (w["a"], w["c"])]; t0, t1 = min(T), max(T)
    ev = sorted((min(w["hi"]), math.dist(w["a"], w["c"])) for w in ([w for w in FW if max(w["lo"]) < 1.5 and fq(w) > qf - 3] or FW)); acc = 0; H = ev[-1][0]      # the eave: where the walls that stand on the ground stop, not a mansard's upper steps
    for z, l in ev:
        acc += l
        if acc > .3 * sum(l for _, l in ev): H = z; break
    steps = rd.get("steps"); base = min(1.9, max(.15, steps * .175)) if steps is not None else (.8 if house else .3 if kind == "apartment" else .1)
    fl = rd.get("fl") or meta.get("floors") or max(1, round((H - base) / 3.2)); fl = max(1, int(round(fl))); lim = 5.2 if kind in ("shop", "other") else 4.4
    while fl > 1 and (H - base - .2) / fl < (2.3 if rd.get("fl") else 2.5): fl -= 1
    if rd.get("fl"): fl += int((H - base - fl * 4.0) // 3.3) if H - base - fl * 4.0 > 3.3 else 0       # the reader counted; more only where a whole floor is left over
    else:
        while (H - base - .2) / fl > lim and fl < 14: fl += 1
    fh = (H - base - .15) / fl; fh = min(fh, 4.0) if rd.get("fl") and kind in ("house", "apartment") else fh; out.update(base=base, fl=fl, fh=fh, H=H)
    # ── the porch: low roofs in front of the main wall, opened up if the photo shows one
    porch = rd.get("porch"); plv = int(rd.get("plv") or 1); has = porch in ("part-l", "part-c", "part-r", "full", "wrap-l", "wrap-r") and not rd.get("enc")
    if not rd: has = house
    lows = []
    for i, b in enumerate(B):
        if i in mains and not (plv > 1 and len(mains) > 1 and b["A"] < .3 * max(B[j]["A"] for j in mains)): continue
        q = [dot(p, n) for p in b["U"].exterior.coords]; tt = [dot(p, t) for p in b["U"].exterior.coords]
        if b["A"] < 2.5 or b["z"] < 2.1 or max(q) < qf + .3 or min(max(tt), t1) - max(min(tt), t0) < .8: continue
        if max(q) - max(min(q), qf - 1) > 5.5 and plv == 1 and not porch: continue
        if b["z"] > base + max(plv, 2 if "giant" in N else 1) * 3.9 + 1.2: continue
        lows.append(i)
    if "recess" in N: lows = []
    bys = {i for i in lows}; Q = None; mq = [dot(p, n) for i in mains for p in B[i]["U"].exterior.coords]; deep = max(mq) - min(mq); giant = "giant" in N
    # Three ways to stand it: under a low roof the laser found, set back under the main roof, or in front where only the photo shows it.
    first = "under" if plv > 1 or H < 4.7 or (giant and church) else "added"; keep = [dict(w) for w in W], list(out["faces"]); found = bys
    for mode in ((["measured"] if has and lows else []) + ([first, "added" if first == "under" else "under"] if has and rd and porch else [])):
        bys = found if mode == "measured" else set()
        if True:
            if mode == "measured":
                for w in W:
                    if w.get("ub") in bys: w["lo"] = [0.0, 0.0]; w["behind"] = True
                W[:] = [w for w in W if w["b"] not in bys]
                for i in lows: porches(out, [B[i]["U"]], lambda p, i=i: min((Z(pl, *p) for g, pl, b in S["faces"] if b == i and g.buffer(.3).contains(Point(p))), default=B[i]["z"]), n, t, base, fh, plv, rd, W, qf, key)
                out["porchmeasured"] = True
            else:
                w_ = t1 - t0; pw = w_ if porch in ("full", "wrap-l", "wrap-r") else min(w_ * .55, 3.4 if plv == 1 else 4.5)
                a = t0 if porch in ("full", "wrap-l", "wrap-r", "part-l") else t1 - pw if porch == "part-r" else (t0 + t1 - pw) / 2; b_ = a + pw
                if mode == "under" and "stacks" in N and plv > 1 and w_ > 11:                # one at each end of the block, or either side of the stair
                    sw = min(5.2, w_ * (.28 if porch != "part-c" else .2)); in_ = 0 if porch != "part-c" else w_ * .19; d = min(2.0, .2 * deep)
                    for a, b_ in ((t0 + in_, t0 + in_ + sw), (t1 - in_ - sw, t1 - in_)):
                        carve(S, B, W, mains, n, t, (a, b_, qf - d, qf + .05)); U = Polygon([at(n, t, qf - d, a), at(n, t, qf - d, b_), at(n, t, qf, b_), at(n, t, qf, a)])
                        porches(out, [U], lambda p: roofz(S, p, H), n, t, base, fh, min(plv, fl), rd, W, qf - d, key, under=True)
                elif mode == "under":                                 # it sits under the main roof: set the wall back behind it
                    d = min(3.4 if church else 2.2, .25 * deep); Q = (a, b_, qf - d, qf + .05); carve(S, B, W, mains, n, t, Q); zr = lambda p: roofz(S, p, H)
                    U = Polygon([at(n, t, qf - d, a), at(n, t, qf - d, b_), at(n, t, qf, b_), at(n, t, qf, a)])
                    if giant and church:                                 # a temple front: the columns carry a gable
                        zE = min(roofz(S, at(n, t, qf - .1, x), H) for x in (a + .2, b_ - .2)) - .8; zr = lambda p: zE + .28; k = max(1, int((b_ - a) / 1.0)); xs = [a + (b_ - a) * i / k for i in range(k + 1)]
                        for x, y in zip(xs, xs[1:]): W.append({**quad(at(n, t, qf - .05, x), at(n, t, qf - .05, y), n, zE, H, b=mains[0]), "hi": [max(zE, roofz(S, at(n, t, qf - .1, v), H)) for v in (x, y)]})
                    porches(out, [U], zr, n, t, base, fh, plv, rd, W, qf - d, key, under=True)
                else:                                                    # the photo shows one the laser's roof doesn't separate
                    d = 1.7 if porch.startswith("part") else 2.0; zt = min(H + .1, base + (2 * fh if "giant" in N else min(3.0, fh - .15))); drawn.add("porch")
                    U = Polygon([at(n, t, qf, a), at(n, t, qf, b_), at(n, t, qf + d, b_), at(n, t, qf + d, a)]); g = -.12; c = zt - g * qf
                    out["faces"].append((U.buffer(.18, join_style=2), (g * n[0], g * n[1], c), "porch")); porches(out, [U], lambda p: Z((g * n[0], g * n[1], c), *p), n, t, base, fh, 1, rd, W, qf, key)
        if out["porch"]: break
        W[:] = [dict(w) for w in keep[0]]; out["faces"] = list(keep[1]); bys = set()
    # ── the openings on the front
    R = runs(W); front = [r for r in R if dot(r["n"], n) > .8 and not r["party"]]
    def put(x, w, z, h, k, f, inferred=False, pool=None):
        """Hang an opening on the nearest-to-the-street wall that has room for it at x; where none has, a smaller one a little further along."""
        for kw, kh, far in ((1, 1, .75), (.8, .92, 1.0), (.62, .8, 1.35)):
            best = None; W_, H_ = max(w * kw, min(w, .42)), h * kh
            for r in pool or front:
                if r["q"] < qf - (7 if house else 22) or r["t1"] - r["t0"] < W_ + .16: continue
                lo, hi_ = r["t0"] + W_ / 2 + .08, r["t1"] - W_ / 2 - .08
                for c in {min(max(x + e, lo), hi_) for e in ((0,) if kw == 1 else (0, -.35, .35, -.7, .7, -1.05, 1.05))}:
                    if abs(c - x) > far or any(c - W_ / 2 < u1 + .06 and c + W_ / 2 > u0 - .06 and z < v1 and z + H_ > v0 for u0, u1, v0, v1 in r.get("used", ())): continue
                    top, foot = room(r, c - W_ / 2, c + W_ / 2)
                    if top < z + H_ + .06 or foot > z + .02: continue
                    s = r["q"] - .8 * abs(c - x)
                    if best is None or s > best[0]: best = (s, r, c)
            if best: break
        if not best: return None
        w, h = W_, H_
        r, c = best[1:]; r.setdefault("used", []).append((c - w / 2, c + w / 2, z, z + h))
        out["openings"].append({"p": at(r["n"], r["t"], r["q"], c), "n": r["n"], "z": z, "w": w, "h": h, "k": k, "f": f, "front": True, "d": int(bool(inferred))}); return r, c
    def tokens(s, n_):
        return [x for x in (s or "").split() if x in WT] or None
    nb = max(1, min(9, round((t1 - t0) / (2.5 if house else 2.9)))); gf, up = tokens(rd.get("gf"), nb), tokens(rd.get("up"), nb)
    if not up: up = ["s"] * nb if not gf else [("s" if x[0] in "DSG?-" else x) for x in gf]
    if not gf:
        gf = list(up) if rd else ["s"] * nb; k = {0: 0, 1: len(gf) // 2, 2: len(gf) - 1}[int(h01(key, "door") * 2.99)]; gf[k] = "D"
    hi = tokens(rd.get("hi"), nb) or up; out["door"] = None; bays = {}
    if church:
        ch = [r for r in R if not r["party"] and r["t1"] - r["t0"] > 2.2]; dr = [c for c in gf if c in ("D", "Ds", "DD")]
        fr = max((r for r in front if r["t1"] - r["t0"] > 2.5 and min(min(w["lo"]) for _, _, w in r["s"]) < 1), key=lambda r: r["q"], default=None)
        if fr:
            k = max(1, len(dr)); L_ = fr["t1"] - fr["t0"]
            for j in range(k):
                g = put(fr["t0"] + (j + .5) * L_ / k if k > 1 else (fr["t0"] + fr["t1"]) / 2, 1.6, base + .02, 2.6, "double", 0, not dr, [fr]); out["door"] = out["door"] or g
            top, foot = room(fr, (fr["t0"] + fr["t1"]) / 2 - 1.2, (fr["t0"] + fr["t1"]) / 2 + 1.2)
            if top - base > 7: put((fr["t0"] + fr["t1"]) / 2, 2.4, base + 3.5, min(4.6, top - base - 4.4), "arched", 1, True, [fr])
        for r in ch:
            if r is fr: continue
            L_ = r["t1"] - r["t0"]; k = max(1, int(L_ / 3.9)); isf = dot(r["n"], n) > .8
            for j in range(k):
                x = r["t0"] + (j + .5) * L_ / k; top, foot = room(r, x - .7, x + .7); foot = max(foot, base); h = min(4.8, (top - foot) * .62)
                if h > 1.1 and top - foot > 2: out["openings"].append({"p": at(r["n"], r["t"], r["q"], x), "n": r["n"], "z": foot + (top - foot - h) * .45, "w": min(1.35, h * .5), "h": h, "k": "arched", "f": 0, "front": isf, "d": 0 if isf and rd.get("gf") else 1})
    if "deck" in N:
        for r in R:
            if r["party"] or r["t1"] - r["t0"] < 3: continue
            top, foot = room(r, r["t0"], r["t1"]); k = max(1, int((top - foot) / 3.1)); m = max(1, round((r["t1"] - r["t0"]) / 6))
            for f in range(k):
                for j in range(m): out["openings"].append({"p": at(r["n"], r["t"], r["q"], r["t0"] + (j + .5) * (r["t1"] - r["t0"]) / m), "n": r["n"], "z": foot + f * 3.1 + 1.05, "w": (r["t1"] - r["t0"]) / m - .5, "h": 1.55, "k": "void", "f": f, "front": dot(r["n"], n) > .8, "d": 0})
    for f in range(0 if church or "deck" in N else fl):
        tk = gf if f == 0 else up if f == 1 else hi; tot = sum(WT[x] for x in tk); m = .3; span = t1 - t0 - 2 * m; u = span / tot; x = t0 + m; z0 = base + f * fh
        wh = min(1.75 if f == 0 else 1.6, fh - 1.15); sill = z0 + (.6 if fh > 3 else .75)
        for c in tk:
            wt = WT[c] * u; cx = x + wt / 2; x += wt; inf = not rd or c == "?"
            if c == "-": continue
            if c == "?": c = "s"
            if c in ("D", "Ds", "DD", "B", "G"):
                w = {"D": .95, "Ds": 1.75, "DD": 1.6, "B": .9, "G": 2.4}[c]; hh = min(2.45 if c == "Ds" else 2.15, fh - .35); g = put(cx, min(w, wt - .1 if wt > .9 else .8), 0.05 if c == "G" else z0 + .02, hh, {"D": "door", "Ds": "sidelit", "DD": "double", "B": "door", "G": "garage"}[c], f, inf)
                if g and f == 0 and c != "G" and out["door"] is None: out["door"] = (g[0], g[1])
            elif c == "S": put(cx, min(3.2, wt - .3), z0 + .45, min(2.3, fh - 1.0), "shop", f, inf)
            elif c == "w": put(cx, min(1.7, wt - .3), sill, wh, "window", f, inf)
            elif c == "v": put(cx, .55, sill + .5, .75, "small", f, inf)
            elif c in "pt" and len(c) == 1:
                k = 2 if c == "p" else 3; w = min(.86, (wt - .35) / k - .08); w = max(w, .5)
                for j in range(k): put(cx + (j - (k - 1) / 2) * (w + .13), w, sill, wh, "window", f, inf)
            elif c == "b":
                near = [r for r in front if 1.0 < r["t1"] - r["t0"] < 4 and abs((r["t0"] + r["t1"]) / 2 - cx) < 1.3 and r["q"] > qf - 4 and any(.25 < r["q"] - o["q"] < 1.8 and min(abs(o["t0"] - r["t1"]), abs(o["t1"] - r["t0"])) < 1.3 for o in front if o is not r)]
                if near:                                          # the footprint already has it
                    r = near[0]; w = min(.8, (r["t1"] - r["t0"]) / 2 - .25); mid = (r["t0"] + r["t1"]) / 2
                    for j in (-.5, .5): put(mid + j * (w + .15), w, sill, wh, "window", f, inf)
                else: bays.setdefault(round(cx * 2 / 1.2), []).append((f, cx, min(2.5, wt - .25), sill, wh))
            else: put(cx, min(.95, max(.6, wt - .35)), sill, wh, "arched" if c == "r" else "window", f, inf)
    if "turret" in N and bays and kind != "garage":
        k = max(bays, key=lambda k: (len(bays[k]), abs(k))); v = bays.pop(k); turret(out, W, v, front, qf, base, fh, H, n, t, t0, t1)
    for v in bays.values(): bay(out, W, front, v, qf, base, fh, put, H)
    # windows in a front gable, and in the dormers
    gw = tokens(rd.get("gwin"), 1)
    for r in front:
        if r["q"] < qf - 5: continue
        pk = max(((max(w["hi"]), dot(w["a"], r["t"]) if w["hi"][0] > w["hi"][1] else dot(w["c"], r["t"])) for _, _, w in r["s"]), default=(0, 0)); lo_ = min(min(w["hi"]) for _, _, w in r["s"])
        if rd.get("up") and (rd.get("fl") == 1 or fl < (rd.get("fl") or 0)) and pk[0] - lo_ > 2.4 and r["b"] in mains and not church:      # a floor inside the gable or gambrel
            tk = tokens(rd["up"] if fl == 1 else rd.get("hi") or rd["up"], 1) or []; z = base + fl * fh + .55; wz = [x for x in (r["t0"] + (r["t1"] - r["t0"]) * q / 40 for q in range(1, 40)) if room(r, x, x)[0] > z + 1.35]
            if tk and wz and wz[-1] - wz[0] > .8:
                sp = wz[-1] - wz[0]; tot = sum(WT[c] for c in tk); x = wz[0]
                for c in tk:
                    wt = WT[c] * sp / tot; k = {"p": 2, "t": 3, "b": 2, "w": 1}.get(c, 1); w = max(.45, min(.85, wt / k - .15))
                    if c != "-":
                        for j in range(k): put(x + wt / 2 + (j - (k - 1) / 2) * (w + .1), w, z, 1.25, "arched" if c == "r" else "small" if c == "v" else "window", fl, c == "?", [r])
                    x += wt
                z += 2.6
                if gw and pk[0] - z > 1: put(pk[1], .6, z - .3, min(1, (pk[0] - z) * .6), "window", fl + 1, False, [r])
                continue
        if pk[0] - max(H, lo_) > 1.5 and r["b"] in mains and (gw or not rd or rd.get("attic")):
            k = sum({"p": 2, "t": 3}.get(c, 1) for c in (gw or ["s"])); w = .7; z = base + fl * fh + .35; h = min(1.35, (pk[0] - z) * .62)
            if h > .5:
                for j in range(min(k, 3)): put(pk[1] + (j - (min(k, 3) - 1) / 2) * (w + .12), w, z, h, "arched" if gw and gw[0] == "r" else "small" if gw and gw[0] == "v" else "window", fl, not gw, [r])
    dm = [r for r in runs(W) if dot(r["n"], n) > .8 and B[r["b"]]["A"] < 16 and B[r["b"]]["z"] > H - .3 and 0.8 < r["t1"] - r["t0"] < 5.5]; dm.sort(key=lambda r: r["t0"]); ds = rd.get("dorm") or []
    for i, r in enumerate(dm):
        s = ds[i] if i < len(ds) else ds[-1] if ds else ""; w0 = r["t1"] - r["t0"]; k = int(s[-1]) if s[-2:] in ("x2", "x3") else max(1, min(3, int(w0 / 1.05))); w = min(.8, (w0 - .25) / k - .1)
        if w < .35: continue
        top, foot = room(r, r["t0"] + .1, r["t1"] - .1); foot = max(foot, H + .1); z = foot + .25; h = min(1.35, top - z - .12)
        if h < .4: continue
        for j in range(k): put((r["t0"] + r["t1"]) / 2 + (j - (k - 1) / 2) * (w + .1), w, z, h, "arched" if "arched" in s else "window", fl, not ds, [r])
    # ── sides and backs: not in the photo, so plain windows where a wall has light and air
    if kind != "garage" and not church and "deck" not in N:
        ob = unary_union([o.buffer(1.1) for o in others]) if others else None
        for r in R:
            if r["party"] or (dot(r["n"], n) > .8 and r["q"] > qf - 5.5) or r["t1"] - r["t0"] < 1.7 or B[r["b"]]["A"] < 9: continue
            L_ = r["t1"] - r["t0"]; mid = Point(at(r["n"], r["t"], r["q"], (r["t0"] + r["t1"]) / 2))
            if ob is not None and ob.contains(mid): continue
            st = side_n is not None and dot(r["n"], side_n) > .8; k = max(1, int((L_ - .5) / (2.6 if st else 3.3))); back = dot(r["n"], n) < -.8
            for f in range(fl + 1):
                z = base + f * fh + (.6 if fh > 3 else .75); h = min(1.5, fh - 1.2)
                for j in range(k):
                    x = r["t0"] + (j + .5) * L_ / k; top, foot = room(r, x - .45, x + .45)
                    if back and f == 0 and j == k // 2 and foot < .1 and top > base + 2.3 and not out.get("rear"):
                        out["rear"] = True; out["openings"].append({"p": at(r["n"], r["t"], r["q"], x), "n": r["n"], "z": base, "w": .9, "h": 2.1, "k": "door", "f": 0, "front": False, "d": 1}); continue
                    if top > z + h + .1 and foot < z - .05: out["openings"].append({"p": at(r["n"], r["t"], r["q"], x), "n": r["n"], "z": z, "w": .85, "h": h, "k": "window", "f": f, "front": False, "d": 1})
    # ── how the wall ends
    top = rd.get("top"); flat = [i for i in mains if B[i]["s"] < .09]
    for r in front:
        if r["b"] not in mains or r["q"] < qf - 3 or r["t1"] - r["t0"] < 1: continue
        z = min(room(r, r["t0"], r["t1"])[0], 60)
        if r["b"] in flat:
            up_ = .75 if top in ("parapet", "parapet-stepped") else .3
            out["cornice"].append({"a": at(r["n"], r["t"], r["q"], r["t0"]), "c": at(r["n"], r["t"], r["q"], r["t1"]), "n": r["n"], "z": z, "up": up_, "k": top or "plain"})
        elif top == "bracketed": out["cornice"].append({"a": at(r["n"], r["t"], r["q"], r["t0"]), "c": at(r["n"], r["t"], r["q"], r["t1"]), "n": r["n"], "z": min(z, H), "up": 0, "k": "brackets"})
    # ── the way in: steps to the door
    if out["door"]:
        r, x = out["door"]; pch = next((p for p in out["porch"] if p["t0"] - .3 < x < p["t1"] + .3), None); ns = max(0, round(base / .175))
        q = pch["q1"] if pch else r["q"]; land = 0 if pch else 1.1
        if ns: out["steps"] = {"p": at(n, t, q + land, min(max(x, pch["t0"] + .7), pch["t1"] - .7) if pch else x), "n": n, "w": min(12, .8 * (pch["t1"] - pch["t0"])) if church and pch else 1.5 if house else 1.8, "ns": ns, "z": base, "land": land}
    out["walls"], out["blocks"], out["steps_in"] = W, B, S["steps"]
    # the ground floor's own outline, porches off: what a new shopfront is cut into
    g = unary_union([b["U"].buffer(.01) for i, b in enumerate(B) if i not in bys and any(w["b"] == i and min(w["lo"]) < .6 for w in W)])
    for q in out["porch"]:
        if q["under"]: g = g.difference(q["U"].buffer(.03))
    g = max(polys(g.buffer(-.15).buffer(.15, join_style=2)), key=lambda x: x.area, default=None); out["ground"] = g.simplify(.06) if g is not None and g.area > 6 else None
    out["faces"] = [(g, pl, "porch" if b in bys else "dorm" if B[b]["A"] < 16 and B[b]["z"] > H else "flat" if B[b]["s"] < .09 else "roof") for g, pl, b in S["faces"]] + out["faces"]
    return out

def roofz(S, p, d):
    return max((Z(pl, *p) for g, pl, b in S["faces"] if g.buffer(.05).contains(Point(p))), default=d)

def carve(S, B, W, mains, n, t, Q):
    """Take the walls out of a strip under the roof and stand new ones along its back and sides."""
    a, b, q0, q1 = Q; new = []
    for w in W:
        if w["b"] not in mains: new.append(w); continue
        A, C = (dot(w["a"], t), dot(w["a"], n)), (dot(w["c"], t), dot(w["c"], n)); k0, k1 = 0.0, 1.0; ok = True
        for p, d, lo, hi in ((A[0], C[0] - A[0], a - .06, b + .06), (A[1], C[1] - A[1], q0, q1 + .5)):
            if abs(d) < 1e-9: ok &= lo <= p <= hi; continue
            u, v = sorted(((lo - p) / d, (hi - p) / d)); k0, k1 = max(k0, u), min(k1, v)
        if not ok or k1 - k0 < 1e-3: new.append(w); continue
        for u, v in ((0, k0), (k1, 1)):
            if (v - u) * math.dist(w["a"], w["c"]) < .08: continue
            P = lambda k: (w["a"][0] + (w["c"][0] - w["a"][0]) * k, w["a"][1] + (w["c"][1] - w["a"][1]) * k); h = lambda e, k: w[e][0] + (w[e][1] - w[e][0]) * k
            new.append({**w, "a": P(u), "c": P(v), "lo": [h("lo", u), h("lo", v)], "hi": [h("hi", u), h("hi", v)]})
    U = unary_union([B[i]["U"] for i in mains])
    for x0, y0, x1, y1, nn in ((a, q0, b, q0, n), (a, q0, a, q1, t), (b, q0, b, q1, (-t[0], -t[1]))):
        if nn is not n and not U.contains(Point(at(n, t, (q0 + q1) / 2, x0 - (.7 if nn is t else -.7)))): continue
        N = max(1, int(max(abs(x1 - x0), abs(y1 - y0)) / 1.0))
        for i in range(N):
            p, c = (at(n, t, y0 + (y1 - y0) * (i + e) / N, x0 + (x1 - x0) * (i + e) / N) for e in (0, 1)); new.append({"a": p, "c": c, "n": nn, "lo": [0.0, 0.0], "hi": [roofz(S, p, 3), roofz(S, c, 3)], "b": mains[0], "outer": True, "ub": None, "party": False, "behind": True})
    W[:] = new

def porches(out, us, zr, n, t, base, fh, plv, rd, W, qw, key, under=False):
    """An open porch: deck, foundation, columns, rails, one set a level."""
    for U in us:
        tt = [dot(p, t) for p in U.exterior.coords]; q1 = max(dot(p, n) for p in U.exterior.coords); st = rd.get("pcol") or ("round" if h01(key, "col") < .55 else "square"); cols, rails, sk = [], [], []
        N = notes(rd); giant = "giant" in N and plv == 1 or "piers" in N; ins = .5 if giant and plv == 1 else .22; lim = 3.4 if giant else 2.9 if st in ("brick", "tapered") else 2.5
        for a, c, L, nn in edges(U.simplify(.08)):
            if L < .5: continue
            m = ((a[0] + c[0]) / 2 + nn[0] * .3, (a[1] + c[1]) / 2 + nn[1] * .3)
            if dot(m, n) < qw - .15 or (dot(nn, n) < -.5): continue                 # the wall's own side
            if any(LineString([w["a"], w["c"]]).distance(Point(m)) < .36 and abs(dot(w["n"], nn)) > .9 and min(w["lo"]) < 1 for w in W): continue
            sk.append((a, c, nn)); d = ((c[0] - a[0]) / L, (c[1] - a[1]) / L); k = max(1, round((L - 2 * ins) / lim))
            pts = [(a[0] + d[0] * (ins + (L - 2 * ins) * i / k) - nn[0] * ins, a[1] + d[1] * (ins + (L - 2 * ins) * i / k) - nn[1] * ins) for i in range(k + 1)]
            for i, p in enumerate(pts):
                if dot(p, n) < qw + .35: continue
                if all(math.dist(p, x) > .5 for x in cols): cols.append(p)
            rails += [(p, q, nn) for p, q in zip(pts, pts[1:])]
        top = [zr(p) for p in cols]
        out["porch"].append({"U": U, "z": base, "fh": fh, "lv": plv, "cols": cols, "top": top, "style": st, "rails": rails, "rail": "none" if rd.get("form") == "church" else rd.get("prail") or ("wood" if h01(key, "rail") < .7 else "none"), "giant": giant, "piers": "piers" in N and plv > 1, "skirt": sk, "t0": min(tt), "t1": max(tt), "q1": q1, "under": under}) if cols else None

def bay(out, W, front, v, qf, base, fh, put, H):
    """A canted bay the footprint doesn't show, over the floors the photo shows it on."""
    v.sort(); f0, cx, w, _, _ = v[0]; f1 = v[-1][0]
    r = max((r for r in front if r["t0"] - .1 < cx - w / 2 and cx + w / 2 < r["t1"] + .1 and r["q"] > qf - 7 and room(r, cx - w / 2, cx + w / 2)[1] < base + f0 * fh + .5), key=lambda r: r["q"], default=None)
    if r is None or w < 1.4:
        for f, c, w_, s, h in v:
            for j in (-1, 0, 1): put(c + j * .8, .7, s, h, "window", f)
        return
    n, t, d = r["n"], r["t"], .6; z0 = 0.0 if f0 == 0 else base + f0 * fh + .1; z1 = min(base + (f1 + 1) * fh - .2, room(r, cx - w / 2, cx + w / 2)[0] - .15); e = .45
    P = [at(n, t, r["q"], cx - w / 2), at(n, t, r["q"] + d, cx - w / 2 + e), at(n, t, r["q"] + d, cx + w / 2 - e), at(n, t, r["q"], cx + w / 2)]; new = []
    for a, c in zip(P, P[1:]):
        L = math.dist(a, c); nn = ((c[1] - a[1]) / L, -(c[0] - a[0]) / L); nn = nn if dot(nn, n) > 0 else (-nn[0], -nn[1]); new.append(quad(a, c, nn, z0, z1, b=r["b"], bay=True))
        for f, _, _, s, h in v:
            ww = min(.95, L - .3) if abs(dot(nn, n)) > .99 else min(.5, L - .22)
            if s + h < z1 - .05: out["openings"].append({"p": ((a[0] + c[0]) / 2, (a[1] + c[1]) / 2), "n": nn, "z": s, "w": ww, "h": h, "k": "window", "f": f, "front": True, "d": 0})
    W += new; g = -.35; out["faces"].append((Polygon(P).buffer(.12, join_style=2), (g * n[0], g * n[1], z1 + .28 - g * r["q"]), "porch"))
    if z0 > 0: out["faces"].append((Polygon(P), (0, 0, z0), "soffit"))

def turret(out, W, v, front, qf, base, fh, H, n, t, t0, t1):
    """A round corner tower, drawn eight-sided, with its cone."""
    v.sort(); cx = v[0][1]; rad = 1.65; cx = min(max(cx, t0 + rad * .75), t1 - rad * .75); near = [r for r in front if r["t0"] - .4 < cx < r["t1"] + .4]; q = max((r["q"] for r in near), default=qf) - .35
    z1 = H + .55; c0 = at(n, t, q, cx); th = math.atan2(n[1], n[0]); P = [(c0[0] + rad * math.cos(th + (i + .5) * math.pi / 4), c0[1] + rad * math.sin(th + (i + .5) * math.pi / 4)) for i in range(8)]
    for i in range(8):
        a, c = P[i], P[(i + 1) % 8]; nn = (math.cos(th + (i + 1) * math.pi / 4), math.sin(th + (i + 1) * math.pi / 4)); W.append(quad(a, c, nn, 0.0, z1, b=near[0]["b"] if near else 0, turret=True))
        e = .3; A, C = ((c0[0] + (p[0] - c0[0]) * (1 + e / rad), c0[1] + (p[1] - c0[1]) * (1 + e / rad)) for p in (a, c)); g = 2.9 / (rad * math.cos(math.pi / 8) + e * math.cos(math.pi / 8)); r_ = (rad + e) * math.cos(math.pi / 8)
        out["faces"].append((Polygon([A, C, c0]), (-g * nn[0], -g * nn[1], z1 + g * r_ + g * dot(c0, nn)), "roof"))
        if dot(nn, n) > -.2:
            m = ((a[0] + c[0]) / 2, (a[1] + c[1]) / 2)
            for f in range(int(H // fh) + 0 if fh else 0):
                z = base + f * fh + (.6 if fh > 3 else .75); h = min(1.6, fh - 1.15)
                if z + h < z1 - .1: out["openings"].append({"p": m, "n": nn, "z": z, "w": .72, "h": h, "k": "window", "f": f, "front": True, "d": 0})
