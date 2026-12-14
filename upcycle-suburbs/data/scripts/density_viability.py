"""A viability model that selects as density rises: which kinds of place a layout can keep within a walk.

Jason (12-10): "Look at success rate and margins for all businesses and public service utilization as a function
of density, and then let's construct a viability model that selects as density increases."

The measure comes from density_measure.py: for each kind of business, how many establishments per 100,000 residents
US counties sustain at each population-weighted density (PWD), from County Business Patterns 2022, which counts every
establishment. That curve is the market's own selection: at each density, what survives, per person.

The model puts each layout's residents on that curve. For a resident whose 15-minute walk (the 928 m disc) holds W
people, the walk's density is W / 2.705 km2; dividing by r turns it into the county PWD scale, where r is fitted on
Hampton Roads today (the people-weighted mean walk density over the people-weighted mean tract density in the same
frame). The expected number of a kind within the walk is then E = n(PWD) * W / 100,000, with n read off the curve
(log-log interpolation between bands, held flat beyond the densest band rather than extrapolated). A kind is
"within a walk" of a resident when E >= 1; "the chance of at least one", 1 - exp(-E), assumes places spread like
people, which they don't quite (they gather on main streets), so the check against what OpenStreetMap shows in
Hampton Roads today is reported beside it.

Pharmacies are the one kind not read from County Business Patterns: their curve counts every pharmacy counter,
including those inside supermarkets and big stores (density_pharmacies.py).

The threshold of a kind is the walk density at which E reaches 1. Listing kinds by threshold is the selection
ladder: the order in which a place picks them up as it gets denser.

    python3 -I data/scripts/density_viability.py     # writes data/output/density_viability.json
"""
import json, os, sys
import numpy as np
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import twin
from unsprawl_spectra import unpack, walkshed, wpct

DATA = os.path.join(HERE, "..")
OUT = os.path.join(DATA, "output", "density_viability.json")
DISC_KM2 = np.pi * 0.928 ** 2

# OpenStreetMap kinds (unsprawl_spectra.py) that match a Census kind, for the check on Hampton Roads today
OSM_MATCH = {"Supermarket": "Supermarket", "Convenience store": "Convenience store", "Pharmacy": "Pharmacy",
             "Cafe or snack bar": "Cafe", "Full-service restaurant": "Restaurant", "Fast food": "Fast food",
             "Bar": "Bar or pub", "Beauty salon": "Hairdresser", "Bank branch": "Bank", "Clothing store": "Clothes shop",
             "Child care": "Child care", "Physician's office": "Doctor or clinic", "Dentist": "Dentist",
             "Gas station": "Filling station", "General auto repair": "Car repair", "Car wash": "Car wash",
             "New car dealer": "Car dealer", "Auto parts store": "Car parts or tyres", "Self storage": "Self storage",
             "Hardware store": "Hardware or DIY", "Furniture store": "Furniture", "Department store": "Department store",
             "Congregation": "Place of worship", "Hospital": "Hospital"}


def frame_tract_pwd():
    """People-weighted tract density for the tracts whose centres fall in the Hampton Roads frame."""
    people = {}
    for line in open(os.path.join(DATA, "raw", "density", "acs", "acsdt5y2023-b01003.dat")):
        g, e, _ = line.split("|")
        if g.startswith("1400000US51"):
            people[g[9:]] = float(e)
    t = pd.read_csv(os.path.join(DATA, "raw", "density", "gaz", "2023_Gaz_tracts_national.txt"), sep="\t", dtype=str)
    t.columns = [c.strip() for c in t.columns]
    t = t[t["GEOID"].str.startswith("51")]
    t["p"] = t["GEOID"].map(people).fillna(0.0); t["km2"] = t["ALAND"].astype(float) / 1e6
    x, y = twin.to_km(twin.FRAMES["hr"], t["INTPTLONG"].astype(float).values, t["INTPTLAT"].astype(float).values)
    t = t[(abs(x) < twin.W_KM / 2) & (abs(y) < twin.H_KM / 2) & (t["p"] > 0) & (t["km2"] > 0)]
    d = t["p"] / t["km2"]
    return float((t["p"] * d).sum() / t["p"].sum()), float(t["p"].sum())


def curve(xs, ys):
    lx = np.log(xs); ly = np.log(np.maximum(ys, 1e-3))
    return lambda pwd: np.exp(np.interp(np.log(np.clip(pwd, xs[0], xs[-1])), lx, ly))


def main():
    M = json.load(open(os.path.join(DATA, "output", "density_measure.json")))
    S = json.load(open(os.path.join(DATA, "output", "spectra.json")))
    C = M["county_curves"]
    xs = np.array([b["pwd"] for b in C["bands"]])
    kinds = [k for k in C["kinds"] if k["kind"] != "All establishments"]
    # Pharmacies on every counter (density_pharmacies.py), not only stores whose main business is pharmacy: County
    # Business Patterns counts a counter inside a supermarket or a Walmart as the store. Jason (12-12), on making it
    # the model's threshold: "Yes, let's rerun the model. This could be MUCH BETTER than we thought :)"
    ph = os.path.join(DATA, "output", "density_pharmacies.json")
    if os.path.exists(ph):
        every = json.load(open(ph))["curves"]["every counter, 2022-06"]
        kinds = [dict(k, per_100k=every, source="every pharmacy counter on Medicare's network lists, June 2022")
                 if k["kind"] == "Pharmacy" else k for k in kinds]
    n_of = {k["kind"]: curve(xs, np.array(k["per_100k"])) for k in kinds}

    U = json.load(open(os.path.join(DATA, "..", "unsprawl-hr", "unsprawl.json")))
    shape = (U["ny"], U["nx"])
    pops = {k: unpack(U[g]["pop"], np.uint16, shape).astype(float) / U["pop_scale"]
            for k, g in (("today", "today"), ("unsprawled", "after"), ("ten", "ten"))}
    pops["barcelona"] = np.load(os.path.join(DATA, "raw", "twin", "grid_bcn.npz"))["pop"]
    five = os.path.join(DATA, "output", "unsprawl_five.json")           # five floors, a fifth of it park (unsprawl.py rules 8-10)
    if os.path.exists(five):
        F = json.load(open(five))
        pops["five"] = unpack(F["five"]["pop"], np.uint16, shape).astype(float) / F["pop_scale"]

    # calibrate walk density to the tract PWD scale on Hampton Roads today
    tract_pwd, tract_people = frame_tract_pwd()
    p = pops["today"]; W = walkshed(p); m = p > 0
    walk_pwd = float((p[m] * W[m] / DISC_KM2).sum() / p[m].sum())
    r = walk_pwd / tract_pwd

    R = dict(calibration=dict(tract_pwd=tract_pwd, tract_people=tract_people, walk_density_pw_mean=walk_pwd, r=r),
             bands=C["bands"], layouts={}, kinds=[])
    cells = {}
    for name, p in pops.items():
        W = walkshed(p); m = p > 0
        w, pw = W[m], p[m]
        pwd = w / DISC_KM2 / r
        cells[name] = (w, pw, pwd)
        R["layouts"][name] = dict(people=float(pw.sum()), pwd_equiv=wpct(pwd, pw), walk_people=wpct(w, pw))

    osm = {k["kind"]: k for k in S["kinds"]}
    grid = np.geomspace(50, 60000, 600)   # walk density, people per km2
    for k in kinds:
        f = n_of[k["kind"]]
        row = dict(kind=k["kind"], group=k["group"], per_100k_by_band=k["per_100k"], layouts={})
        E_grid = f(grid / r) / 1e5 * grid * DISC_KM2
        hit = np.where(E_grid >= 1)[0]
        row["threshold_walk_density"] = float(grid[hit[0]]) if len(hit) else None
        row["threshold_walk_people"] = float(grid[hit[0]] * DISC_KM2) if len(hit) else None
        for name, (w, pw, pwd) in cells.items():
            E = f(pwd) / 1e5 * w
            row["layouts"][name] = dict(median=wpct(E, pw)["p50"], share_ge1=float((pw * (E >= 1)).sum() / pw.sum()),
                                        share_poisson=float((pw * (1 - np.exp(-E))).sum() / pw.sum()),
                                        # how many the whole layout sustains, at each resident's own density
                                        region_total=float((f(pwd) * pw).sum() / 1e5))
        o = osm.get(OSM_MATCH.get(k["kind"], ""))
        if o:
            row["osm_today_any"] = o["within_walk_today_any"]; row["osm_kind"] = o["kind"]
        R["kinds"].append(row)

    # variety: how many kinds the median resident has within a walk
    R["variety"] = {}
    for name, (w, pw, pwd) in cells.items():
        cnt = np.zeros(len(w))
        for k in kinds:
            cnt += (n_of[k["kind"]](pwd) / 1e5 * w >= 1)
        R["variety"][name] = dict(**wpct(cnt, pw), of=len(kinds))

    # turnover and age by the county PWD band each layout's median resident falls in
    D = M["dynamics"]; edges = [b["pwd_lo"] for b in D["bands"]] + [1e12]
    def band_of(x):
        return int(np.searchsorted(edges, x, side="right") - 1)
    R["turnover"] = {}
    for name, L in R["layouts"].items():
        b = band_of(L["pwd_equiv"]["p50"])
        R["turnover"][name] = dict(band_from=edges[b], age_11_plus=D["age"][b],
                                   exit={s["sector"]: s["exit"][b] for s in D["sectors"]},
                                   entry={s["sector"]: s["entry"][b] for s in D["sectors"]})

    json.dump(R, open(OUT, "w"), indent=1)

    cal = R["calibration"]
    print(f"calibration: frame tract PWD {cal['tract_pwd']:.0f}/km2, walk density {cal['walk_density_pw_mean']:.0f}, r = {r:.2f}")
    for name, L in R["layouts"].items():
        print(f"  {name:11} PWD-equivalent median {L['pwd_equiv']['p50']:8,.0f}   walk people median {L['walk_people']['p50']:8,.0f}"
              f"   kinds within a walk (median) {R['variety'][name]['p50']:.0f} of {len(kinds)}")
    print(f"\n{'kind':42}{'threshold':>10} | chance of one within a walk: today unspr  ten  BCN | OSM today | region total: today unspr ten")
    for k in sorted(R["kinds"], key=lambda k: k["threshold_walk_density"] or 1e9):
        L = k["layouts"]; th = k["threshold_walk_density"]
        print(f"{k['kind']:42}{(f'{th:10,.0f}' if th else '     never')} | {L['today']['share_poisson']:5.0%} {L['unsprawled']['share_poisson']:5.0%}"
              f" {L['ten']['share_poisson']:5.0%} {L['barcelona']['share_poisson']:5.0%} | "
              + (f"{k['osm_today_any']:5.0%}    " if "osm_today_any" in k else "          ")
              + f"| {L['today']['region_total']:7.0f} {L['unsprawled']['region_total']:6.0f} {L['ten']['region_total']:6.0f}")
    print("\nturnover:", json.dumps({n: dict(band=t["band_from"], age11=round(t["age_11_plus"], 1),
                                            retail_exit=round(t["exit"]["Retail"], 1), food_exit=round(t["exit"]["Food and lodging"], 1))
                                    for n, t in R["turnover"].items()}))


if __name__ == "__main__":
    main()
