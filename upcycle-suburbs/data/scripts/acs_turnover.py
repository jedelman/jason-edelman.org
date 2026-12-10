"""How long do people stay? Norfolk's turnover beside its neighbours, Virginia and the US.

Census Bureau, American Community Survey 2024 1-year estimates, from the table-based
summary file (no API key needed):
  B07003  residence one year ago (population 1 year and over)
  B25038  tenure by year householder moved into unit (occupied housing units)
  B23025  employment status, including armed forces (population 16 and over)

Writes output/turnover.json. Run: python3 scripts/acs_turnover.py
"""
import csv, json, math, os, urllib.request

BASE = "https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/data/1YRData/acsdt1y2024-{}.dat"
HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "..", "raw", "acs24")
OUT = os.path.join(HERE, "..", "output", "turnover.json")
PLACES = {
    "0500000US51710": "Norfolk", "0500000US51810": "Virginia Beach", "0500000US51550": "Chesapeake",
    "0500000US51740": "Portsmouth", "0500000US51700": "Newport News", "0500000US51650": "Hampton",
    "0400000US51": "Virginia", "0100000US": "United States",
}


def table(name):
    os.makedirs(RAW, exist_ok=True)
    path = os.path.join(RAW, f"{name}.dat")
    if not os.path.exists(path):
        urllib.request.urlretrieve(BASE.format(name), path)
    rows = {}
    with open(path, newline="") as f:
        r = csv.reader(f, delimiter="|")
        head = next(r)
        for row in r:
            if row[0] in PLACES:
                rows[PLACES[row[0]]] = dict(zip(head, row))
    return rows


def share(rec, prefix, num, den):
    """Estimate and 90% margin of error of a share (Census approximation for a proportion)."""
    e = lambda i: float(rec[f"{prefix}_E{i:03d}"])
    m = lambda i: float(rec[f"{prefix}_M{i:03d}"])
    x, d = sum(e(i) for i in num), e(den)
    mx, md = math.sqrt(sum(m(i) ** 2 for i in num)), m(den)
    p = x / d
    inside = mx ** 2 - p ** 2 * md ** 2
    moe = math.sqrt(inside if inside > 0 else mx ** 2 + p ** 2 * md ** 2) / d
    return {"count": round(x), "of": round(d), "share": round(p, 4), "moe": round(moe, 4)}


def main():
    b07, b25, b23 = table("b07003"), table("b25038"), table("b23025")
    out = {"source": "ACS 2024 1-year, tables B07003, B25038, B23025", "places": {}}
    for name in PLACES.values():
        out["places"][name] = {
            # moved into this county or independent city from elsewhere in Virginia, another state, or abroad
            "arrived_past_year": share(b07[name], "B07003", (10, 13, 16), 1),
            "moved_past_year": share(b07[name], "B07003", (7, 10, 13, 16), 1),
            "households_moved_in_2020_or_later": share(b25[name], "B25038", (3, 4, 10, 11), 1),
            "renters_moved_in_2020_or_later": share(b25[name], "B25038", (10, 11), 9),
            "owners_moved_in_2020_or_later": share(b25[name], "B25038", (3, 4), 2),
            "households_moved_in_1999_or_earlier": share(b25[name], "B25038", (7, 8, 14, 15), 1),
            "owner_occupied": share(b25[name], "B25038", (2,), 1),
            "armed_forces_16_plus": share(b23[name], "B23025", (6,), 1),
        }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(out, open(OUT, "w"), indent=1)
    for name, v in out["places"].items():
        print(f"{name:15} arrived {v['arrived_past_year']['share']:.1%} ±{v['arrived_past_year']['moe']:.1%}  "
              f"moved in 2020+ {v['households_moved_in_2020_or_later']['share']:.1%}  "
              f"renters {v['renters_moved_in_2020_or_later']['share']:.1%}  "
              f"pre-2000 {v['households_moved_in_1999_or_earlier']['share']:.1%}  "
              f"armed {v['armed_forces_16_plus']['share']:.1%}")


if __name__ == "__main__":
    main()
