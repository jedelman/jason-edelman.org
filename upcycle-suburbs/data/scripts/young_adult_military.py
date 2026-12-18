"""Do military regions keep fewer of their young? A check on young_adult_migration.py.

Stay rate: Census Bureau, Migration Patterns (od_pooled.csv), the share of people born in the US in 1984-92 who
lived in the same commuting zone at 16 and at 26. The sample is everyone, military families included.
Armed share: ACS 2019-23 5-year, table B23025 (armed forces over population 16 and over), summed over each zone's
counties with the Bureau's own crosswalk (cz_county_crosswalk.csv).

Zones with 2,000+ children at 16, Hampton Roads' two left out of the fit, weighted by children. Controls: log zone
size. Two shapes: a line in the armed share, and bands (2-4%, 4%+) against under 2%. Hampton Roads' zones are then
predicted with and without their armed share. Standard errors are HC1.

Writes output/young_adults_military.json. Run: python3 scripts/young_adult_military.py
"""
import csv, json, math, os, urllib.request
import numpy as np

MIG = "https://www2.census.gov/ces/migration/"
ACS = "https://www2.census.gov/programs-surveys/acs/summary_file/2023/table-based-SF/data/5YRData/acsdt5y2023-b23025.dat"
HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "..", "raw", "migration")
OUT = os.path.join(HERE, "..", "output", "young_adults_military.json")
HR = ("2000", "2500")  # Virginia Beach (Southside) and Newport News (Peninsula)


def get(url, name):
    os.makedirs(RAW, exist_ok=True)
    path = os.path.join(RAW, name)
    if not os.path.exists(path):
        urllib.request.urlretrieve(url, path)
    return path


def fit(rows, X, y):
    Xa = np.array([X(r) for r in rows], float)
    ya = np.array([y(r) for r in rows], float)
    w = np.sqrt(np.array([r["kids"] for r in rows], float))
    Xw, yw = Xa * w[:, None], ya * w
    b, *_ = np.linalg.lstsq(Xw, yw, rcond=None)
    e = yw - Xw @ b
    bread = np.linalg.inv(Xw.T @ Xw)
    V = bread @ ((Xw * e[:, None]).T @ (Xw * e[:, None])) @ bread * len(ya) / (len(ya) - Xa.shape[1])
    return b, np.sqrt(np.diag(V))


def main():
    counties = {}
    for r in csv.DictReader(open(get(MIG + "cz_county_crosswalk.csv", "cz_county_crosswalk.csv"), newline="")):
        counties.setdefault(r["cz"], set()).add(r["county"].zfill(5))
    arm, pop = {}, {}
    for line in open(get(ACS, "acsdt5y2023-b23025.dat")):
        if line.startswith("0500000US"):
            f = line.split("|")
            arm[f[0][-5:]], pop[f[0][-5:]] = int(f[11]), int(f[1])
    flows, kids, name = {}, {}, {}
    for r in csv.DictReader(open(get(MIG + "od_pooled.csv", "od_pooled.csv"), newline="")):
        flows.setdefault(r["o_cz"], {})[r["d_cz"]] = float(r["n"])
        kids[r["o_cz"]] = float(r["n_tot_o"])
        name[r["o_cz"]] = r["o_cz_name"]

    rows = []
    for cz, fl in flows.items():
        cs = counties.get(cz, set())
        # Zones with a county the 2023 ACS no longer has (Connecticut's planning regions, Valdez-Cordova) are left
        # out; Bedford city VA (51515) merged into Bedford County, which is in the same zone.
        if not cs or any(c not in pop and c != "51515" for c in cs) or kids[cz] < 2000:
            continue
        p = sum(pop.get(c, 0) for c in cs)
        rows.append({"cz": cz, "name": name[cz], "kids": kids[cz], "stay": fl.get(cz, 0) / kids[cz],
                     "armed": 100 * sum(arm.get(c, 0) for c in cs) / p})
    fit_rows = [r for r in rows if r["cz"] not in HR]
    shapes = {
        "line": lambda r: [1, r["armed"], math.log(r["kids"])],
        "bands": lambda r: [1, 1.0 if 2 <= r["armed"] < 4 else 0.0, 1.0 if r["armed"] >= 4 else 0.0, math.log(r["kids"])],
    }
    out = {
        "source": "Census Bureau Migration Patterns (od_pooled.csv, born 1984-92, location at 16 and 26); "
                  "ACS 2019-23 5-year B23025",
        "zones_in_fit": len(fit_rows),
        "us_stay_kid_weighted": round(sum(r["stay"] * r["kids"] for r in fit_rows) / sum(r["kids"] for r in fit_rows), 4),
        "bands": {},
        "fits": {},
    }
    for lo, hi in ((0, 2), (2, 4), (4, 100)):
        g = [r for r in fit_rows if lo <= r["armed"] < hi]
        out["bands"][f"{lo}-{hi}%"] = {"zones": len(g), "stay": round(sum(r["stay"] * r["kids"] for r in g) / sum(r["kids"] for r in g), 4)}
    by = {r["cz"]: r for r in rows}
    for shape, X in shapes.items():
        b, se = fit(fit_rows, X, lambda r: r["stay"])
        res = {"armed_coef_pts": [round(100 * b[i], 2) for i in range(1, len(b) - 1)],
               "armed_ci95_pts": [[round(100 * (b[i] - 1.96 * se[i]), 2), round(100 * (b[i] + 1.96 * se[i]), 2)]
                                  for i in range(1, len(b) - 1)]}
        for cz in HR:
            r = by[cz]
            x = np.array(X(r), float)
            x0 = x.copy()
            x0[1:-1] = 0
            res[r["name"]] = {"armed_pct": round(r["armed"], 2), "stay": round(r["stay"], 4),
                              "predicted": round(float(x @ b), 4), "predicted_without_military": round(float(x0 @ b), 4)}
        out["fits"][shape] = res
    out["most_military_zones"] = [{"name": r["name"], "armed_pct": round(r["armed"], 1), "stay": round(r["stay"], 3)}
                                  for r in sorted(rows, key=lambda r: -r["armed"])[:16]]
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(out, open(OUT, "w"), indent=1)
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
