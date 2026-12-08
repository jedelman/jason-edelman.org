"""Assets for driving and walking (climate/index.html): the metro comparison and Norfolk's scenario. Reads
data/output/metros.json (analyze_metros.py); writes climate/climate.json.

    python3 data/scripts/build_climate.py
"""
import json
import os

HERE = os.path.dirname(__file__)
OUTD = os.path.join(HERE, "../output")
PAGE = os.path.join(HERE, "../../climate")


def short(name):
    city, states = name.rsplit(", ", 1)
    return f"{city.split('-')[0]}, {states.split('-')[0]}"


def main():
    os.makedirs(PAGE, exist_ok=True)
    J = json.load(open(os.path.join(OUTD, "metros.json")))
    out = {k: J[k] for k in ("calibration", "k_jobs", "r_ft", "norfolk_metro", "distance", "replaced_trip_miles",
                             "walked_leg_minutes", "slopes", "near_density_corr", "norfolk_against_the_line",
                             "households_per_home", "per_household", "scenarios", "borrowed")}
    out["metros"] = [dict(cbsa=m["cbsa"], name=m["name"], short=short(m["name"]), n=m["households"],
                          near=round(m["near"], 3), walked=round(m["walked"], 1), driven=round(m["driven"], 1),
                          visits=round(m["visits"], 1), miles=round(m["miles"]), walk_share=round(m["walk_share"], 3))
                     for m in J["metros"]]
    with open(os.path.join(PAGE, "climate.json"), "w") as f:
        json.dump(out, f, separators=(",", ":"))
    print(f"climate.json: {len(out['metros'])} metros, {os.path.getsize(os.path.join(PAGE, 'climate.json')) / 1e3:.0f} KB")


if __name__ == "__main__":
    main()
