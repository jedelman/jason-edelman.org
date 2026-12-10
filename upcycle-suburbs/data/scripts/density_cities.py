"""Where four cities' shops land on the density curves.

For each kind of place, a city's own count per 100,000 residents is placed where it meets the national curve
(County Business Patterns 2022 by county density band, from density_measure.json): the density at which US counties,
on average, keep that many per person. So a city is plotted by its shops, not by where its residents live.

Hampton Roads (the seven cities), New York (five boroughs) and San Diego (San Diego County) use County Business
Patterns 2022, the same source as the curves. Barcelona uses OpenStreetMap for the twin map's frame (spectra.json),
only for kinds OSM maps about as completely as the Census counts in Hampton Roads.

Writes data/output/density_cities.json.
"""
import collections, csv, json, math, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import density_measure as dm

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
        print(f"\n{name}: people {c['people'] and round(c['people']):,}  resident PWD {c['resident_pwd']:,.0f}  by its shops {c['by_its_shops'] and round(c['by_its_shops']):,} (n={c['by_its_shops_n']})")
        for k in ("Supermarket", "Gas station", "Laundromat", "Pharmacy", "Bakery", "Bar", "Congregation", "New car dealer", "Theater company", "Full-service restaurant"):
            m = c["marks"].get(k)
            if m: print(f"   {k:24} rate {m['rate']:6.1f}  lands {m['x']:8,.0f}  range {m['lo'] and round(m['lo'])}–{m['hi'] and round(m['hi'])} {m['side'] or ''} {'inf' if m['informative'] else 'flat'}")


if __name__ == "__main__":
    main()
