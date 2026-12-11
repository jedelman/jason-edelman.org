"""Assets for cars (cars/index.html): what goes with fewer cars, the 52 metros, and what a car fewer is worth. Reads
data/output/norfolk_cars.json (analyze_cars.py); writes cars/cars.json.

    python3 data/scripts/build_cars.py
"""
import json
import os

HERE = os.path.dirname(__file__)
OUTD = os.path.join(HERE, "../output")
PAGE = os.path.join(HERE, "../../cars")

# Rows of the chart: (group, label, measure, the fit it comes from). Each row is the measure's coefficient times its
# interquartile range across the block groups, so rows read in the same unit: what a typical difference goes with.
ROWS = [
    ("The household", "Median income", "linc", ["lj45"]),
    ("The household", "Share renting", "renters", ["lj45"]),
    ("Homes and reach", "Homes per acre", "ldens", ["lj45"]),
    ("Homes and reach", "Jobs within 45 min by transit", "lj45", ["lj45"]),
    ("Homes and reach", "Jobs within a 10-min walk", "ljobs10", ["ljobs10"]),
    ("Shops within a walk", "A small shop, 5 min", "near_small", ["near_small"]),
    ("Shops within a walk", "A small shop off a fast road, 5 min", "near_off", ["near_off"]),
    ("Shops within a walk", "A convenience store or supermarket, 5 min", "near_groc", ["near_groc"]),
    ("Shops within a walk", "A convenience store or supermarket, 10 min", "groc10", ["groc10"]),
    ("Shops within a walk", "Shop jobs within a 10-min walk", "lshop10", ["lshop10"]),
]


# The measure's quartiles in its own units, for the hover and the table: (column, unit).
NATURAL = {"linc": ("income", "usd"), "renters": ("renters", "renting"), "ldens": ("homes_acre", "homes"),
           "lj45": ("j45", "jobs"), "ljobs10": ("jobs10", "jobs"), "lshop10": ("shop10", "shop jobs"),
           "near_small": ("near_small", "of homes"), "near_off": ("near_off", "of homes"),
           "near_groc": ("near_groc", "of homes"), "groc10": ("groc10", "of homes")}


def main():
    os.makedirs(PAGE, exist_ok=True)
    J = json.load(open(os.path.join(OUTD, "norfolk_cars.json")))
    A = J["norfolk_block_groups"]
    rows = []
    for group, label, k, spec in ROWS:
        col, unit = NATURAL[k]
        q = A["sample"]["quantiles"][col]
        r = {"group": group, "label": label, "key": k, "iqr": A["iqr"][k], "q25": q["0.25"], "q75": q["0.75"],
             "unit": unit}
        for y in ("cars_per_hh", "carless", "two_plus"):
            c = next(f for f in A["fits"][y] if f["measures"] == spec)["coef"][k]
            r[y] = dict(v=round(c["b"] * A["iqr"][k], 4), lo=round(c["ci90"][0] * A["iqr"][k], 4),
                        hi=round(c["ci90"][1] * A["iqr"][k], 4), p=c["p"])
        rows.append(r)
    out = dict(sample=A["sample"], levers=A["levers"], rows=rows, ranks=J["metros"]["ranks"],
               line=J["metros"]["line"], household=J["metros"]["household"], metros=J["metros"]["metros"],
               car=J["least_driven_car"], worth=J["a_car_fewer"])
    with open(os.path.join(PAGE, "cars.json"), "w") as f:
        json.dump(out, f, separators=(",", ":"))
    print(f"cars.json: {len(rows)} rows, {len(out['metros'])} metros, "
          f"{os.path.getsize(os.path.join(PAGE, 'cars.json')) / 1e3:.0f} KB")


if __name__ == "__main__":
    main()
