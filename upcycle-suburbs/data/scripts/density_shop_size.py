"""How big is a shop where people live closer together? (2026-12-11; Jason: "The opportunity for shopkeepers is
smaller shops in denser neighborhoods.")

County Business Patterns 2022 by county: paid employees per establishment, and the share of establishments with
fewer than five and fewer than ten employees, by the county's population-weighted density (the bands of
density_measure.py). Employment in small cells is noise-infused by the Census Bureau; sums over a band's counties
wash most of it out. Size classes are suppressed where a county has under three establishments in a class ("N"),
so the shares are taken over the establishments whose class is published, and that coverage is reported.

    python3 scripts/density_shop_size.py      # output/density_shop_size.json
"""
import collections
import csv
import json
import os

import pandas as pd

import density_measure as M

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "output", "density_shop_size.json")
# NAICS 2017 codes, as County Business Patterns 2022 uses them
KINDS = [("All retail", ["44----"]), ("Food and drink places", ["722///"]), ("Supermarkets", ["445110"]),
         ("Restaurants, full service", ["722511"]), ("Limited-service restaurants", ["722513"]),
         ("Cafes and snack bars", ["722515"]), ("Bars", ["722410"]), ("Bakeries", ["445291"]),
         ("Clothing stores", ["4481//"]), ("Hardware stores", ["444130"]), ("Pharmacies", ["446110"]),
         ("Barbers and salons", ["81211/"]), ("Personal and laundry services", ["812///"]),
         ("Book stores", ["451211"]), ("Florists", ["453110"]), ("Home centers", ["444110"]),
         ("Warehouse clubs and supercenters", ["452311"]), ("Gas stations with convenience", ["447110"])]
SIZES = ["n<5", "n5_9", "n10_19", "n20_49", "n50_99", "n100_249", "n250_499", "n500_999", "n1000"]


def num(x):
    try:
        return float(x)
    except ValueError:
        return None


def main():
    people = M.acs_people()
    _, county, _ = M.geography(people)
    county["band"] = pd.cut(county["pwd"], M.COUNTY_EDGES, labels=False, right=False)
    band = county["band"].to_dict()
    want = {c: k for k, cs in KINDS for c in cs}
    nb = len(M.COUNTY_EDGES) - 1
    acc = {k: [collections.Counter() for _ in range(nb)] for k, _ in KINDS}
    seen = set()
    with open(os.path.join(HERE, "..", "raw", "reach", "cbp", "cbp22co.txt"), encoding="latin-1") as f:
        for r in csv.DictReader(f):
            k = want.get(r["naics"])
            b = band.get(r["fipstate"] + r["fipscty"])
            if not k or b is None or b != b:
                continue
            seen.add(r["naics"])
            a = acc[k][int(b)]
            a["est"] += float(r["est"]); a["emp"] += float(r["emp"])
            cls = [num(r[s]) for s in SIZES]
            a["classed"] += sum(c for c in cls if c is not None)
            a["lt5"] += cls[0] or 0.0
            a["lt10"] += (cls[0] or 0.0) + (cls[1] or 0.0)
    out = dict(edges=M.COUNTY_EDGES[:-1], missing_codes=sorted(set(want) - seen), kinds=[])
    for k, _ in KINDS:
        rows = []
        for i in range(nb):
            a = acc[k][i]
            rows.append(dict(band=i, establishments=a["est"], employees_per_establishment=a["emp"] / a["est"] if a["est"] else None,
                             share_under_5=a["lt5"] / a["classed"] if a["classed"] else None,
                             share_under_10=a["lt10"] / a["classed"] if a["classed"] else None,
                             size_class_coverage=a["classed"] / a["est"] if a["est"] else None))
        out["kinds"].append(dict(kind=k, bands=rows))
    json.dump(out, open(OUT, "w"), indent=1)
    print("county PWD bands (people per km2):", M.COUNTY_EDGES[:-1], " missing codes:", out["missing_codes"])
    print(f"{'employees per establishment':34}" + "".join(f"{e:>8}" for e in M.COUNTY_EDGES[:-1]))
    for kk in out["kinds"]:
        print(f"{kk['kind'][:33]:34}" + "".join(f"{(b['employees_per_establishment'] or 0):8.1f}" for b in kk["bands"]))
    print(f"\n{'share with under 10 employees':34}")
    for kk in out["kinds"]:
        print(f"{kk['kind'][:33]:34}" + "".join(f"{(b['share_under_10'] or 0):8.0%}" for b in kk["bands"])
              + f"   coverage {min((b['size_class_coverage'] or 0) for b in kk['bands']):.0%}+")


if __name__ == "__main__":
    main()
