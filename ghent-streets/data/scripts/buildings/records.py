"""Every building's record, from the measured roofs and the photo readings. Usage: records.py out.pkl [idx,idx,...]"""
from paths import GHENT, SURVEY, READINGS
import json, math, pickle, sys, os, time, collections, re
import multiprocessing as mp, numpy as np
from shapely.geometry import Polygon, LineString, Point
from shapely import set_precision
from shapely.strtree import STRtree
from shapely.affinity import affine_transform
from facade import facade, h01
U = json.load(open("union.json")); A3 = pickle.load(open("roofs.pkl", "rb"))
from corners import bad
R = A3
s = json.load(open(SURVEY)); e = json.load(open(GHENT)); DX, DY = -101.742, -18.593
PAR = {p["gpin"]: dict(p, stories=None) for p in e["parcels"]}; PAR.update({p["gpin"]: p for p in s["parcels"]})
ST = collections.defaultdict(list)
for q in s["streets"]: ST[q["name"]].append(LineString([(x + DX, y + DY) for x, y in q["line"]]))
for q in e["streets"]: ST[q["name"]].append(LineString(q["line"]))
ALLST = [l for v in ST.values() for l in v]; TST = STRtree(ALLST)
P = [Polygon(u["poly"]).buffer(0) for u in U]; T = STRtree(P)
# where the explorer's footprint covers several of the survey's, the survey's finer ones are drawn
COVER = {}
for j, u in enumerate(U):
    if u["s"] is not None: continue
    k = [int(i) for i in T.query(P[j]) if U[int(i)]["s"] is not None and P[j].intersection(P[int(i)]).area > .5 * min(P[int(i)].area, P[j].area)]
    if k and sum(P[j].intersection(P[i]).area for i in k) > .8 * P[j].area: COVER[j] = k
READ = {}
for f in sorted(os.listdir(READINGS)):
    if f.startswith("h"):
        for l in open(os.path.join(READINGS, f)):
            if l.strip():
                q = json.loads(l)
                if (q.get("see") or 0) >= .2: READ[q["k"]] = q
main = {}
for i, u in enumerate(U):
    if i in COVER or not u["parcel"]: continue
    if u["parcel"] not in main or P[i].area > P[main[u["parcel"]]].area: main[u["parcel"]] = i
def norm(a): return re.sub(r"\bW\b\.?", "WEST", (a or "").upper())
def front(i):
    u, p = U[i], PAR.get(U[i]["parcel"]); c = P[i].centroid; name = None
    if p:
        ad = " ".join((p["address"] or "").split(" ")[1:])
        name = next((n for n in ST if n == ad or norm(n) == norm(ad)), None)
        if name and min(l.distance(c) for l in ST[name]) > 70: name = None
        if not name and p["streets"]: q = p["streets"][0]; name = q if isinstance(q, str) else q[0]
    L = ST[name] if name in ST else [ALLST[k] for k in TST.query(c.buffer(80))] or ALLST[:1]
    l = min(L, key=lambda l: l.distance(c)); q = l.interpolate(l.project(c)); d = math.dist((q.x, q.y), (c.x, c.y)) or 1; side = None
    if p and p.get("corner") and len(p["streets"]) > 1:
        n2 = [x if isinstance(x, str) else x[0] for x in p["streets"]]; n2 = next((x for x in n2 if x != name), None)
        if n2 in ST: l2 = min(ST[n2], key=lambda l: l.distance(c)); q2 = l2.interpolate(l2.project(c)); d2 = math.dist((q2.x, q2.y), (c.x, c.y)) or 1; side = ((q2.x - c.x) / d2, (q2.y - c.y) / d2)
    return ((q.x - c.x) / d, (q.y - c.y) / d), side
HOUSE = ("Single Family", "Duplex", "Triplex", "Fourplex")
def kind(i, rd):
    u, p = U[i], PAR.get(U[i]["parcel"])
    if u["type"] == "garage" or (P[i].area < 60 and main.get(u["parcel"]) != i): return "garage"
    f = (rd or {}).get("form")
    if f: return "house" if f in ("house", "semi", "row") else "apartment" if f == "apartment" else "shop" if f == "shop" else "garage" if f == "garage" else "other"
    if p and main.get(u["parcel"]) == i:
        if (p["use"] or "").startswith(HOUSE): return "house"
        if (p["use"] or "") in ("Apartment", "Condominium", "Co-op"): return "apartment"
        if (p["use"] or "") == "Commercial": return "shop"
    return "house" if u["type"] == "residential" and P[i].area < 260 else "apartment" if u["type"] == "residential" else "shop" if u["type"] == "commercial" else "other"
def one(i):
    u, r = U[i], R[i]; F = r.get("poly") or P[i]; rd = READ.get(u["parcel"]) if u["parcel"] and main.get(u["parcel"]) == i else None; kd = kind(i, rd); meas = bool(r["faces"]) and r.get("fit", 0) > .3
    if r["faces"] and F.area < 45 and r.get("fit", 0) < .62: meas = False
    if meas: th, o, faces, ch = r["th"], r["o"], r["faces"], r.get("chimneys", [])
    else:                                                          # the laser can't tell: a plain roof at the City's height
        from roofs import main_axis
        th = main_axis(F); o = np.array(F.centroid.coords[0]); ch = []; c, sn = math.cos(th), math.sin(th); Fu = Polygon((np.array(F.exterior.coords) - o) @ np.array([[c, -sn], [sn, c]])); h = min(u["h"] or (3 if F.area < 60 else 7), 3.2 if F.area < 60 else 99)
        faces = [(Fu, (0., 0., float(h)))]
    c, sn = math.cos(th), math.sin(th); rot = lambda v: (c * v[0] + sn * v[1], -sn * v[0] + c * v[1]); fn, sd = front(i)
    if (rd or {}).get("form") == "church" and meas:               # a church's front is its gable end on a street, the one in its address if it has one
        pl = max((q for q in faces if math.hypot(q[1][0], q[1][1]) > .25), key=lambda q: q[0].area, default=None)
        if pl:
            g = math.atan2(pl[1][1], pl[1][0]) + th + math.pi / 2; C = P[i].centroid; ad = norm(" ".join((PAR[u["parcel"]]["address"] or "").split(" ")[1:])); ends = []
            for e in (g, g + math.pi):
                for nm, ls in ST.items():
                    l = min(ls, key=lambda l: l.distance(C)); q = l.interpolate(l.project(C)); d = math.dist((q.x, q.y), (C.x, C.y)); v = ((q.x - C.x) / (d or 1), (q.y - C.y) / (d or 1))
                    if d < 75 and v[0] * math.cos(e) + v[1] * math.sin(e) > .9: ends.append((norm(nm) != ad, d, (math.cos(e), math.sin(e))))
            if ends: fn, sd = min(ends)[2], None
    oth = [affine_transform(P[int(j)], [c, sn, -sn, c, -c * o[0] - sn * o[1], sn * o[0] - c * o[1]]) for j in T.query(F.buffer(3)) if int(j) != i and int(j) not in COVER and P[int(j)].intersection(F).area < .3 * min(F.area, P[int(j)].area)]
    p = PAR.get(u["parcel"]) or {}
    faces = [(q, pl) for g, pl in faces for q in ([g] if g.is_valid else [x for x in getattr(g.buffer(0), "geoms", [g.buffer(0)])]) if q.area > .1]
    meta = {"key": u["parcel"] or f"b{i}", "kind": kd, "floors": p.get("stories") if main.get(u["parcel"]) == i else None}; box = Polygon((np.array(F.exterior.coords) - o) @ np.array([[c, -sn], [sn, c]])).buffer(0); h0 = float(np.median([pl[0] * g.centroid.x + pl[1] * g.centroid.y + pl[2] for g, pl in faces]))
    snap = lambda e: [(q, pl) for g, pl in faces for q in getattr(set_precision(g, e), "geoms", [set_precision(g, e)]) if q.geom_type == "Polygon" and q.area > .1]
    f = None
    for k, fs in enumerate((lambda: faces, lambda: snap(.01), lambda: snap(.05), lambda: [(box, (0., 0., h0))])):      # a roof whose pieces won't cut cleanly is tried again on a coarser grid, then drawn flat
        try: f = facade(fs(), ch, rot(fn), rd, meta, oth, rot(sd) if sd else None); break
        except Exception as ex:
            if k == 3: import traceback; return i, {"err": traceback.format_exc()[-400:]}
    meas = meas and k < 3; f["tries"] = k
    f.update(i=i, th=th, o=[float(x) for x in o], rd=rd, kind=kd, meas=meas, parcel=u["parcel"], chim=ch, s=u["s"], e=u["e"], type=u["type"], inn=u["in"], fit=r.get("fit")); return i, f
if __name__ == "__main__":
    K = [int(x) for x in sys.argv[2].split(",")] if len(sys.argv) > 2 else [i for i in range(len(U)) if i not in COVER]; t0 = time.time()
    with mp.get_context("fork").Pool(4) as pool: out = dict(pool.imap_unordered(one, K, chunksize=4))
    bad = {i: r for i, r in out.items() if "err" in r}; out = {i: r for i, r in out.items() if "err" not in r}
    pickle.dump({"rec": out, "cover": COVER}, open(sys.argv[1], "wb")); print(len(out), "records,", len(bad), "failed,", len(READ), "readings,", len(COVER), "explorer footprints split,", round(time.time() - t0), "s")
    print(collections.Counter(r["err"].strip().splitlines()[-1][:110] for r in bad.values()).most_common(8)); [print(i, r["err"]) for i, r in list(bad.items())[:2]]
    ok = list(out.values()); print("cut on a coarser grid", sum(0 < r["tries"] < 3 for r in ok), "drawn flat", sum(r["tries"] == 3 for r in ok)); print("openings", sum(len(r["openings"]) for r in ok), "porches", sum(len(r["porch"]) for r in ok), "walls", sum(len(r["walls"]) for r in ok), "faces", sum(len(r["faces"]) for r in ok))
