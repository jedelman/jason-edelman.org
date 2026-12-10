"""Who grows up here and stays? Census Bureau Migration Patterns (Chetty, Hendren, Jones, Porter and others).

People born in the US in 1984-92: where they lived at 16 (origin commuting zone) and at 26 (destination).
Hampton Roads is two commuting zones: 2000 "Virginia Beach" (Norfolk, Virginia Beach, Chesapeake, Portsmouth,
Suffolk and northeastern North Carolina) and 2500 "Newport News" (the Peninsula).

Writes output/young_adults.json. Run: python3 scripts/young_adult_migration.py
"""
import csv, json, os, urllib.request

BASE = "https://www2.census.gov/ces/migration/"
HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "..", "raw", "migration")
OUT = os.path.join(HERE, "..", "output", "young_adults.json")
HR = {"2000", "2500"}


def get(name):
    os.makedirs(RAW, exist_ok=True)
    path = os.path.join(RAW, name)
    if not os.path.exists(path):
        urllib.request.urlretrieve(BASE + name, path)
    return path


def main():
    rows = list(csv.DictReader(open(get("od_pooled.csv"), newline="")))
    stay = {r["o_cz"]: r for r in rows if r["o_cz"] == r["d_cz"]}
    kids = {cz: int(stay[cz]["n_tot_o"]) for cz in HR}
    in_hr = sum(int(r["n"]) for r in rows if r["o_cz"] in HR and r["d_cz"] in HR)
    us_kids = sum(int(r["n_tot_o"]) for r in stay.values())
    us_stay = sum(float(r["pr_d_o"]) * int(r["n_tot_o"]) for r in stay.values())
    top = sorted((r for r in rows if r["o_cz"] in HR and r["d_cz"] not in HR), key=lambda r: -int(r["n"]))
    dest = {}
    for r in top:
        dest[r["d_cz_name"] + ", " + r["d_state_name"]] = dest.get(r["d_cz_name"] + ", " + r["d_state_name"], 0) + int(r["n"])
    out = {
        "source": "Census Bureau, Migration Patterns, od_pooled.csv (born 1984-92; location at 16 and 26)",
        "hampton_roads": {"at_16": sum(kids.values()), "here_at_26": in_hr, "elsewhere_share": round(1 - in_hr / sum(kids.values()), 4)},
        "by_commuting_zone": {stay[cz]["o_cz_name"]: {"at_16": kids[cz], "same_cz_at_26": round(float(stay[cz]["pr_d_o"]), 4)} for cz in sorted(HR)},
        "us_same_cz_at_26": round(us_stay / us_kids, 4),
        "top_destinations": dict(sorted(dest.items(), key=lambda kv: -kv[1])[:8]),
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(out, open(OUT, "w"), indent=1)
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
