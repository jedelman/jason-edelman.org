"""Where four cities' shops land on the density curves.

For each kind of place, a city's own count per 100,000 residents is placed where it meets the national curve
(County Business Patterns 2022 by county density band, from density_measure.json): the density at which US counties,
on average, keep that many per person. So a city is plotted by its shops, not by where its residents live.

Hampton Roads (the seven cities), New York (five boroughs) and San Diego (San Diego County) use County Business
Patterns 2022, the same source as the curves. Barcelona uses the city's own census of ground-floor premises (2024)
when data/raw/density/bcn/2024_CensComercial_BCN.csv is present, for the municipality, with its people from INE's
padron (1 January 2024) and its density measured on the twin map's GHSL grid inside the city boundary. Without the file
it falls back to OpenStreetMap for the twin map's frame (spectra.json), only for kinds OSM maps about as completely as
the Census counts in Hampton Roads.

Writes data/output/density_cities.json.
"""
import collections, csv, json, math, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import density_measure as dm
import twin
from unsprawl_spectra import walkshed, wpct

DATA = os.path.join(HERE, "..")
OUT = os.path.join(DATA, "output", "density_cities.json")
CITIES = {
    "Hampton Roads": dict(counties=["51710", "51810", "51550", "51740", "51800", "51650", "51700"],
                          note="the seven cities: Norfolk, Virginia Beach, Chesapeake, Portsmouth, Suffolk, Hampton, Newport News"),
    "New York": dict(counties=["36005", "36047", "36061", "36081", "36085"], note="the five boroughs"),
    "San Diego": dict(counties=["06073"], note="San Diego County"),
}
OSM_MATCH = {"Supermarket": "Supermarket", "Convenience store": "Convenience store", "Bakery": "Bakery", "Pharmacy": "Pharmacy",
             "Cafe or snack bar": "Cafe", "Full-service restaurant": "Restaurant", "Fast food": "Fast food",
             "Bar": "Bar or pub", "Beauty salon": "Hairdresser", "Bank branch": "Bank", "Clothing store": "Clothes shop",
             "Child care": "Child care", "Physician's office": "Doctor or clinic", "Dentist": "Dentist",
             "Gas station": "Filling station", "General auto repair": "Car repair", "Car wash": "Car wash",
             "New car dealer": "Car dealer", "Self storage": "Self storage", "Hardware store": "Hardware or DIY",
             "Furniture store": "Furniture", "Department store": "Department store", "Congregation": "Place of worship",
             "Hospital": "Hospital"}
# Barcelona's census (Cens de locals en planta baixa, 2024): activity codes (Codi_Activitat_2022) for the kinds whose
# definition matches a single US industry closely enough. Left out on purpose: bars and cafes (a Spanish "bar" is both),
# clothing (the US kind is family clothing stores only), barbers (counted with hairdressers), banks (counted with
# insurance), doctors, dentists and therapists (one health category), car dealers (new, used and motorcycles together),
# auto repair (counted with appliance repair), pets and vets together, toys and sports together, parking (garages
# include private ones), and department stores with hypermarkets.
BCN_CENSUS = os.path.join(DATA, "raw", "density", "bcn", "2024_CensComercial_BCN.csv")
BCN_PEOPLE = 1702547     # INE, Padron municipal, Barcelona municipality, 1 January 2024 (raw/twin/osm_admin/ine_2861.json)
BCN_MAP = {"Supermarket": ["1000020"], "Bakery": ["1006000"], "Liquor store": ["1001000"],
           "Full-service restaurant": ["1400002"], "Fast food": ["1400003"], "Pharmacy": ["2002000"],
           "Bookstore": ["5003000"], "Florist": ["3001000"], "Gift shop": ["7004010"], "Jewelry store": ["4001000"],
           "Electronics store": ["5000000"], "Dollar store": ["7004020"], "Hardware store": ["3004000"],
           "Furniture store": ["3003000"], "Beauty salon": ["1600600"], "Dry cleaner": ["1600800"], "Gym": ["1700310"],
           "Congregation": ["1700400"], "Gas station": ["2000000"]}
BCN_NOTES = {"Supermarket": "self-service grocers of every size", "Bakery": "bread, pastry and dairy shops",
             "Bookstore": "books, newspapers and magazines", "Gift shop": "souvenir shops",
             "Electronics store": "computer shops", "Dollar store": "basars (variety stores)",
             "Beauty salon": "hairdressers, barbers included", "Congregation": "religious premises on the ground floor",
             "Gas station": "fuel sellers"}
# A bracket for the definitions: Barcelona's census counts every ground-floor premises, one-person shops included;
# County Business Patterns counts only establishments with employees. Census Nonemployer Statistics 2022 (by county,
# NAICS 2022, at the finest level published) adds every sole proprietor, home-based ones included, so US storefronts lie
# between CBP and CBP + nonemployers.
NES_FILE = os.path.join(DATA, "raw", "density", "nes", "nonemp22co.txt")
NES_CODES = {"Supermarket": ["445110", "44511", "4451"], "Bakery": ["445291", "44529", "4452"],
             "Liquor store": ["445320", "44532", "4453"], "Full-service restaurant": ["722511"], "Fast food": ["722513"],
             "Pharmacy": ["456110", "45611", "4561"], "Bookstore": ["459210", "45921", "4592"],
             "Florist": ["459310", "45931", "4593"], "Gift shop": ["459420", "45942", "4594"],
             "Jewelry store": ["458310", "45831", "4583"], "Electronics store": ["449210", "44921", "4492"],
             "Dollar store": ["455219", "45521", "4552"], "Hardware store": ["444140", "44414", "4441"],
             "Furniture store": ["449110", "44911", "4491"], "Beauty salon": ["812112"],
             "Dry cleaner": ["812320", "81232", "8123"], "Gym": ["713940", "71394", "7139"],
             "Congregation": ["813110", "81311", "8131"], "Gas station": ["457110", "45711", "4571"]}
OSM_OK = (0.67, 1.5)     # OSM per person / Census per person in Hampton Roads: inside this, OSM counts as complete enough
FLAT = 1.15              # a landing is the stretch of density where the curve is within this factor of the city's rate


def land(xs, ys, r, near):
    """Where rate r meets the curve (log-log, between band centres): the crossing nearest `near`, and the stretch of
    density where the curve stays within FLAT of r around it. Returns (x, lo, hi, side) with side 'below'/'above'
    when r is off the curve's range."""
    lx = np.log(xs); ly = np.log(np.maximum(ys, 1e-6)); lr = math.log(max(r, 1e-6))
    grid = np.linspace(lx[0], lx[-1], 2000); g = np.interp(grid, lx, ly)
    d = g - lr
    cross = [grid[i] - d[i] * (grid[i + 1] - grid[i]) / (d[i + 1] - d[i]) for i in range(len(grid) - 1) if d[i] == 0 or d[i] * d[i + 1] < 0]
    if not cross:
        i = int(np.argmin(np.abs(d)))
        return float(math.exp(grid[i])), None, None, ("off_high" if d[i] < 0 else "off_low")
    c = min(cross, key=lambda v: abs(v - math.log(near)))
    ok = np.abs(d) <= math.log(FLAT)
    i = int(np.argmin(np.abs(grid - c)))
    a = i
    while a > 0 and ok[a - 1]: a -= 1
    b = i
    while b < len(grid) - 1 and ok[b + 1]: b += 1
    return float(math.exp(c)), float(math.exp(grid[a])), float(math.exp(grid[b])), None


def barcelona_city(V):
    """Barcelona municipality on the twin map's grid: GHSL people inside the OSM boundary, and their walk density on
    the tract-PWD scale (walks reach across the city line, as people do)."""
    from shapely.geometry import LineString, Point
    from shapely.ops import polygonize, unary_union
    from shapely import contains_xy
    f = twin.FRAMES["bcn"]
    els = json.load(open(os.path.join(DATA, "raw", "twin", "osm_admin", "bcn_munis.json")))["elements"]
    rel = next(e for e in els if e.get("tags", {}).get("ine:municipio") == "08019")
    lines = []
    for m in rel["members"]:
        if m.get("type") == "way" and m.get("role") == "outer" and m.get("geometry"):
            lon = np.array([g["lon"] for g in m["geometry"]]); lat = np.array([g["lat"] for g in m["geometry"]])
            x, y = twin.to_km(f, lon, lat); lines.append(LineString(np.c_[x, y]))
    poly = unary_union(list(polygonize(unary_union(lines))))
    pop = np.load(os.path.join(DATA, "raw", "twin", "grid_bcn.npz"))["pop"]
    ny, nx = pop.shape
    X, Y = np.meshgrid((np.arange(nx) + 0.5) * twin.CELL_KM - twin.W_KM / 2, twin.H_KM / 2 - (np.arange(ny) + 0.5) * twin.CELL_KM)
    inside = contains_xy(poly, X, Y)
    W = walkshed(pop); r = V["calibration"]["r"]
    m = inside & (pop > 0)
    pwd = W[m] / (np.pi * 0.928 ** 2) / r
    return dict(area_km2=float(poly.area), ghsl_people=float(pop[m].sum()),
                pwd_mean=float((pop[m] * pwd).sum() / pop[m].sum()), pwd_pct=wpct(pwd, pop[m]))


def nes_bracket(county, curves):
    """Per 100,000 in the densest county band: employer establishments (the curve) and nonemployers added."""
    import pandas as pd
    cd = county.copy(); cd["band"] = pd.cut(cd["pwd"], dm.COUNTY_EDGES, labels=False, right=False)
    top = set(cd.index[cd["band"] == len(dm.COUNTY_EDGES) - 2]); ptop = float(cd.loc[list(top), "pop"].sum())
    allc = {c for v in NES_CODES.values() for c in v}; n = collections.defaultdict(float)
    with open(NES_FILE) as fh:
        for r in csv.DictReader(fh):
            if r["NAICS"] in allc and r["ESTAB"] and r["ST"] + r["CTY"] in top:
                n[r["NAICS"]] += float(r["ESTAB"])
    out = {}
    for k, cs in NES_CODES.items():
        code = next((c for c in cs if n.get(c, 0) > 0), None)
        nes = n.get(code, 0.0) / ptop * 1e5 if code else None
        out[k] = dict(employer=float(curves[k][-1]), nonemployer=nes, code=code)
    return dict(counties=sorted(top), people=ptop, kinds=out)


def barcelona_census():
    n = collections.Counter(); total = active = 0
    code_kind = {c: k for k, cs in BCN_MAP.items() for c in cs}
    with open(BCN_CENSUS, encoding="utf-8-sig") as fh:
        for r in csv.DictReader(fh):
            total += 1
            if r["Codi_Principal_Activitat"] != "1":       # 1 = Actiu; the rest are empty premises
                continue
            active += 1
            k = code_kind.get(r["Codi_Activitat_2022"])
            if k:
                n[k] += 1
    return n, total, active


def main():
    M = json.load(open(os.path.join(DATA, "output", "density_measure.json")))
    V = json.load(open(os.path.join(DATA, "output", "density_viability.json")))
    S = json.load(open(os.path.join(DATA, "output", "spectra.json")))
    cc = M["county_curves"]; xs = np.array([b["pwd"] for b in cc["bands"]])
    curves = {k["kind"]: np.array(k["per_100k"]) for k in cc["kinds"]}

    people = dm.acs_people()
    t, county, _ = dm.geography(people)
    want = {c: k for k, _, cs in dm.KINDS for c in cs}
    est = collections.defaultdict(lambda: collections.defaultdict(float))
    with open(os.path.join(DATA, "raw", "reach", "cbp", "cbp22co.txt"), encoding="latin-1") as f:
        for r in csv.DictReader(f):
            k = want.get(r["naics"])
            if k:
                est[k][r["fipstate"] + r["fipscty"]] += float(r["est"])

    cities = {}
    for name, c in CITIES.items():
        tt = t[t["county"].isin(c["counties"])]
        pop = float(tt["pop"].sum()); pwd = float((tt["pop"] * tt["dens"]).sum() / pop)
        rates = {k: sum(est[k].get(f, 0.0) for f in c["counties"]) / pop * 1e5 for k, _, _ in dm.KINDS}
        cities[name] = dict(note=c["note"], source="County Business Patterns 2022", people=pop, resident_pwd=pwd, rates=rates)

    osm = {k["kind"]: k for k in S["kinds"]}
    hr = cities["Hampton Roads"]["rates"]
    bcn_rates, osm_check = {}, {}
    for kind, ok in OSM_MATCH.items():
        o = osm.get(ok)
        if not o or not hr.get(kind):
            continue
        ratio = o["hr_per_100k"] / hr[kind]
        osm_check[kind] = dict(osm_kind=ok, osm_hr_per_100k=o["hr_per_100k"], census_hr_per_100k=hr[kind], ratio=ratio,
                               used=OSM_OK[0] <= ratio <= OSM_OK[1])
        if OSM_OK[0] <= ratio <= OSM_OK[1]:
            bcn_rates[kind] = o["bcn_per_100k"]
    sup = osm["Supermarket"]
    if os.path.exists(BCN_CENSUS):
        n, total, active = barcelona_census()
        city = barcelona_city(V)
        cities["Barcelona"] = dict(note="the municipality of Barcelona", source="Cens de locals en planta baixa 2024 (Ajuntament de Barcelona)",
                                   people=BCN_PEOPLE, resident_pwd=city["pwd_mean"],
                                   rates={k: n[k] / BCN_PEOPLE * 1e5 for k in BCN_MAP},
                                   counts=dict(n), census=dict(premises=total, active=active), city=city, kind_notes=BCN_NOTES)
        if os.path.exists(NES_FILE):
            br = nes_bracket(county, curves)
            for k, v in br["kinds"].items():
                r = cities["Barcelona"]["rates"][k]
                v.update(barcelona=r, over_employer=r / v["employer"],
                         over_all=(r / (v["employer"] + v["nonemployer"])) if v["nonemployer"] is not None else None)
            cities["Barcelona"]["bracket"] = br
    else:
        cities["Barcelona"] = dict(note="the twin map's 44 by 36 km frame around Barcelona", source="OpenStreetMap (spectra.json)",
                                   people=sup["bcn"] / sup["bcn_per_100k"] * 1e5, resident_pwd=V["layouts"]["barcelona"]["pwd_equiv"]["p50"], rates=bcn_rates)

    out = dict(meta=dict(flat_factor=FLAT, osm_ok=OSM_OK, band_pwd=xs.tolist(),
                         method="Each city's rate per 100,000 for a kind is placed where it meets the county curve; the "
                                "range is where the curve stays within 15% of that rate."),
               osm_check=osm_check, cities={})
    for name, c in cities.items():
        marks = {}
        for kind, r in c["rates"].items():
            if kind not in curves or kind == "All establishments":
                continue
            x, lo, hi, side = land(xs, curves[kind], r, c["resident_pwd"])
            span = (math.log(curves[kind].max()) - math.log(max(curves[kind].min(), 1e-6)))
            marks[kind] = dict(rate=r, x=x, lo=lo, hi=hi, side=side, informative=bool(span > math.log(2.5)))
        good = [math.log(m["x"]) for m in marks.values() if m["informative"] and not m["side"] and m["lo"] and m["hi"] / m["lo"] < 4]
        c2 = dict(c); c2["marks"] = marks
        c2["by_its_shops"] = float(math.exp(np.median(good))) if good else None
        c2["by_its_shops_n"] = len(good)
        c2["rates"] = {k: v for k, v in c["rates"].items()}
        out["cities"][name] = c2
    json.dump(out, open(OUT, "w"), indent=1)

    print("OSM completeness in Hampton Roads (OSM / Census):")
    for k, v in osm_check.items():
        print(f"  {k:28} {v['ratio']:5.2f} {'used' if v['used'] else ''}")
    for name, c in out["cities"].items():
        print(f"\n{name}: people {c['people'] and round(c['people']):,}  resident PWD {c['resident_pwd']:,.0f}  by its shops {c['by_its_shops'] and round(c['by_its_shops'])} (n={c['by_its_shops_n']})")
        for k in ("Supermarket", "Gas station", "Laundromat", "Pharmacy", "Bakery", "Bar", "Congregation", "New car dealer", "Theater company", "Full-service restaurant"):
            m = c["marks"].get(k)
            if m: print(f"   {k:24} rate {m['rate']:6.1f}  lands {m['x']:8,.0f}  range {m['lo'] and round(m['lo'])}–{m['hi'] and round(m['hi'])} {m['side'] or ''} {'inf' if m['informative'] else 'flat'}")


    b = out["cities"]["Barcelona"]
    if b.get("bracket"):
        print(f"\nBarcelona against the densest US counties ({', '.join(b['bracket']['counties'])}), per 100,000:")
        for k, v in b["bracket"]["kinds"].items():
            ne = v["nonemployer"]
            print(f"  {k:24} BCN {v['barcelona']:6.1f} | employers {v['employer']:6.1f} ({v['over_employer']:4.1f}x)"
                  f" | + nonemployers {v['employer'] + (ne or 0):6.1f} ({(v['over_all'] or float('nan')):4.1f}x) {v['code'] or 'none published'}")
        print("  city:", {k: (round(v) if isinstance(v, float) else v) for k, v in b["city"].items() if k != "pwd_pct"}, b["census"])


if __name__ == "__main__":
    main()
