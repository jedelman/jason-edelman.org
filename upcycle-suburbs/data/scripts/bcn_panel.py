"""Barcelona's ground floor, premise by premise: the Ajuntament's censuses of ground-floor premises for 2016, 2022 and
2024, linked by the city's own premise IDs (ID_Bcn_2016 back to 2016, ID_Global between 2022 and 2024).

A business is taken to survive at its premise if the premise is active at both ends under the same name (normalised,
fuzzy match 0.8); a new name or an empty premise is a closure. Yearly rates are fitted to each premise's own interval
between revisions (the censuses are rolling), as a constant hazard. Premises that leave the census are counted but kept
out of the rates. Inputs are downloaded by hand from Open Data BCN (the portal refuses automated downloads) into
data/raw/density/bcn/; 2019 is not used. Writes data/output/bcn_panel.json."""
import sys, os, csv, json, collections, unicodedata, re, difflib, datetime as dt, math, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); DATA = os.path.join(HERE, "..")
D = os.path.join(DATA, "raw", "density", "bcn"); OUT = os.path.join(DATA, "output", "bcn_panel.json")
FILES = {2016: "2016_CENS_LOCALS_PlantaBaixa.csv", 2022: "2022_CensComercialBCN.csv", 2024: "2024_CensComercial_BCN.csv"}
sys.path.insert(0, HERE)
import twin
from unsprawl_spectra import walkshed
from density_cities import BCN_MAP
V = json.load(open(os.path.join(DATA, "output", "density_viability.json"))); rr = V["calibration"]["r"]
f = twin.FRAMES["bcn"]; pop = np.load(os.path.join(DATA, "raw", "twin", "grid_bcn.npz"))["pop"]; ny, nx = pop.shape
W = walkshed(pop) / (np.pi * 0.928 ** 2) / rr
def wd(lon, lat):
    try: x, y = twin.to_km(f, np.array([float(lon)]), np.array([float(lat)]))
    except ValueError: return float("nan")
    ix = int((x[0] + twin.W_KM / 2) // twin.CELL_KM); iy = int((twin.H_KM / 2 - y[0]) // twin.CELL_KM)
    return float(W[iy, ix]) if 0 <= ix < nx and 0 <= iy < ny else float("nan")
def load(y): return list(csv.DictReader(open(os.path.join(D, FILES[y]), encoding="utf-8-sig")))
A, B, C = load(2016), load(2022), load(2024)
STOP = {"SL", "SA", "SLU", "SCP", "SC", "CB", "SN", "THE", "EL", "LA", "LES", "ELS", "DE", "DEL", "I", "Y"}
def norm(s):
    s = unicodedata.normalize("NFKD", (s or "").upper()); s = "".join(c for c in s if not unicodedata.combining(c))
    w = [t for t in re.split(r"[^A-Z0-9]+", s) if t and t not in STOP]; return " ".join(w)
def same_name(a, b):
    if not a or not b: return None
    if a == b or (len(a) >= 4 and (a in b or b in a)): return True
    return difflib.SequenceMatcher(None, a, b).ratio() >= 0.8
def day(s):
    try: d = dt.date.fromisoformat(s[:10]); return d if d.year >= 2015 else None
    except ValueError: return None
# one record shape for all three years
def rec16(r): return dict(active=r["ID_PRINCIP"] == "1", empty=r["ID_PRINCIP"] == "0", known=r["ID_PRINCIP"] != "2",
                          grp=r["ID_GRUPACT"], name=norm(r["N_LOCAL"]), date=day(r["DATA"]), lon=r["LONGITUD"], lat=r["LATITUD"], kind=None)
KIND = {c: k for k, cs in BCN_MAP.items() for c in cs}
def recN(r): return dict(active=r["Codi_Principal_Activitat"] == "1", empty=r["Codi_Principal_Activitat"] == "0", known=True,
                         grp=r["Codi_Grup_Activitat"], name=norm(r["Nom_Local"]), date=day(r["Data_Revisio"]),
                         lon=r["Longitud"], lat=r["Latitud"], kind=KIND.get(r["Codi_Activitat_2022"]))
a = {r["ID_BCN"]: rec16(r) for r in A}
b = {r["ID_Global"]: recN(r) | {"id16": r["ID_Bcn_2016"]} for r in B}
c = {r["ID_Global"]: recN(r) | {"id16": r["ID_Bcn_2016"]} for r in C}
c_by16 = {v["id16"]: v for v in c.values() if v["id16"]}
def outcome(x, y):
    """x active at t0. y the same premise at t1, or None if the premise left the census."""
    if y is None: return "gone"
    if y["empty"]: return "empty"
    if not y["active"]: return "unknown"
    s = same_name(x["name"], y["name"])
    if s is True: return "same"
    if s is False: return "new_same_use" if x["grp"] == y["grp"] else "new_other_use"
    return "unnamed_same_use" if x["grp"] == y["grp"] else "new_other_use"
def mle(T, y):
    """Constant yearly hazard from interval-censored outcomes: S(T) = exp(-lam T)."""
    T = np.asarray(T, float); y = np.asarray(y, bool)
    if y.sum() == 0 or len(T) == 0: return None
    lo, hi = 1e-6, 5.0
    for _ in range(80):
        lam = (lo + hi) / 2; g = (y * T * np.exp(-lam * T) / np.maximum(1 - np.exp(-lam * T), 1e-12)).sum() - ((~y) * T).sum()
        lo, hi = (lam, hi) if g > 0 else (lo, lam)
    return 1 - math.exp(-lam)          # share closing per year
EDGES = [0, 15000, 20000, 25000, 30000, 35000, 40000, 1e9]
def band(d): return None if d != d else next(i for i in range(len(EDGES) - 1) if EDGES[i] <= d < EDGES[i + 1])
res = {}
b_by16 = {v["id16"]: v for v in b.values() if v["id16"]}
for label, t0, link in [("2022-2024", b, lambda k, x: c.get(k)), ("2016-2022", a, lambda k, x: b_by16.get(k)),
                        ("2016-2024", a, lambda k, x: c_by16.get(k))]:
    rows = []
    for k, x in t0.items():
        if not x["active"] or not x["date"]: continue
        y = link(k, x); o = outcome(x, y)
        T = ((y["date"] - x["date"]).days / 365.25) if (y and y["date"]) else None
        rows.append(dict(o=o, T=T, d=wd(x["lon"], x["lat"]), grp=x["grp"], kind=x["kind"], named=bool(x["name"])))
    n = len(rows); oc = collections.Counter(r["o"] for r in rows)
    # business survival, among premises named at both ends: same name = same business
    nm = [r for r in rows if r["o"] in ("same", "new_same_use", "new_other_use", "empty") and r["T"] and r["T"] > 0.25 and r["named"]]
    def rate(rs): return mle([r["T"] for r in rs], [r["o"] != "same" for r in rs]) if len(rs) >= 40 else None
    def emptyrate(rs): return mle([r["T"] for r in rs], [r["o"] == "empty" for r in rs]) if len(rs) >= 40 else None
    bands = []
    for i in range(len(EDGES) - 1):
        rs = [r for r in nm if band(r["d"]) == i]
        bands.append(dict(lo=EDGES[i], n=len(rs), close=rate(rs), to_empty=emptyrate(rs)))
    kinds = {}
    for kk in BCN_MAP:
        rs = [r for r in nm if r["kind"] == kk]
        if len(rs) >= 40: kinds[kk] = dict(n=len(rs), close=rate(rs))
    grps = {}
    for g in sorted({r["grp"] for r in nm}, key=lambda s: int(s) if s.isdigit() else 999):
        rs = [r for r in nm if r["grp"] == g]
        if len(rs) >= 100: grps[g] = dict(n=len(rs), close=rate(rs), to_empty=emptyrate(rs))
    Ts = [r["T"] for r in nm]
    res[label] = dict(active_t0=n, outcomes=dict(oc), named_pairs=len(nm), years_median=float(np.median(Ts)) if Ts else None,
                      close=rate(nm), to_empty=emptyrate(nm), bands=bands, kinds=kinds, groups=grps)
# empty premises filling 2022 -> 2024
fill = []
for k, x in b.items():
    if not x["empty"] or not x["date"]: continue
    y = c.get(k)
    if y is None or not y["date"]: continue
    fill.append(dict(T=(y["date"] - x["date"]).days / 365.25, y=y["active"], d=wd(x["lon"], x["lat"])))
fb = []
for i in range(len(EDGES) - 1):
    rs = [r for r in fill if band(r["d"]) == i]
    fb.append(dict(lo=EDGES[i], n=len(rs), fill=mle([r["T"] for r in rs], [r["y"] for r in rs]) if len(rs) >= 40 else None))
res["empty_2022_fill"] = dict(n=len(fill), filled=sum(r["y"] for r in fill), fill=mle([r["T"] for r in fill], [r["y"] for r in fill]), bands=fb)
res["premises"] = {"2016": len(A), "2022": len(B), "2024": len(C),
                   "2016_active": sum(v["active"] for v in a.values()), "2016_unknown": sum(not v["known"] for v in a.values()),
                   "2016_in_2024": sum(k in c_by16 for k in a), "2022_in_2024": sum(k in c for k in b)}
json.dump(res, open(OUT, "w"), indent=1, default=str)
for L in ("2022-2024", "2016-2022", "2016-2024"):
    R = res[L]; print(f"\n== {L}: active at start {R['active_t0']}, named pairs {R['named_pairs']}, median gap {R['years_median']:.2f} y")
    print("   outcomes:", R["outcomes"])
    print(f"   business closing a year {R['close']:.1%}, of which to empty {R['to_empty']:.1%}")
    print("   by walk density:", [(b_['lo'], b_['n'], f"{b_['close']:.1%}" if b_['close'] else None, f"{b_['to_empty']:.1%}" if b_['to_empty'] else None) for b_ in R["bands"]])
    if R["kinds"]: print("   kinds:", sorted(((k, v['n'], f"{v['close']:.1%}") for k, v in R["kinds"].items()), key=lambda t: t[2]))
    print("   groups:", [(g, v['n'], f"{v['close']:.1%}", f"{v['to_empty']:.1%}") for g, v in R["groups"].items()])
print("\nempty in 2022, filled by 2024:", res["empty_2022_fill"]["filled"], "of", res["empty_2022_fill"]["n"], f"yearly {res['empty_2022_fill']['fill']:.1%}",
      [(x['lo'], x['n'], f"{x['fill']:.1%}" if x['fill'] else None) for x in res["empty_2022_fill"]["bands"]])
print(res["premises"])
