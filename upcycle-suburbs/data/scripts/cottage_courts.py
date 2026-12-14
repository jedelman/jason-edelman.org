"""Cottage courts in place of five-floor courtyard buildings: how many homes an acre, and how far they take the car-free test.

Jason, 12-14: "Could we hack this with cottage courts? Or does the geometry not pencil below 5 floors?" (the hack: a
VA loan finances one owner-occupied building, so a court of detached cottages on trust ground takes one veteran's
loan per home).

The geometry uses the minimums of Oregon's model code for cottage clusters, as a yardstick (Norfolk has no such code):
the 2025 Large Cities code (OAR 660-008-0410, adopted 4 Dec 2025) allows up to 12 cottages a cluster, an average
footprint of 900 sq ft or less for cottages over 15 ft, 25 ft high, 5 ft setbacks, a common courtyard of 150 sq ft a
cottage and at least 15 ft wide, no parking required, and sets a minimum density of one home per 3,630 sq ft of net
site area; the 2021 model code (OAR 660-046) asks 6 ft between cottages. The home is the model's: 2.5 people at
40 m2 each, so 1,076 sq ft, on two floors: a 20 x 27 ft footprint (540 sq ft).

Layouts (two rows of six cottages facing the courtyard, the court open to the street at its ends):
  tight      the courtyard at its 15 ft minimum, no private yards
  with yards a 20 ft courtyard and a 10 ft yard behind each cottage
  floor      Oregon's minimum density, the least a cottage court there may build
Each density runs through infill_norfolk.py (HOMES_ACRE) with every route every 10 minutes (SWEEP=f10), the model's
carried case, and is set against the five-floor run.

Usage: python3 scripts/cottage_courts.py
"""
import json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "output")
ACRE_SF = 43560.0
W, D, SEP, SET = 20.0, 27.0, 6.0, 5.0      # footprint, separation, setback (ft)
ROW = 6


def court(courtyard, yard):
    width = ROW * W + (ROW - 1) * SEP + 2 * SET
    depth = 2 * SET + 2 * yard + 2 * D + courtyard
    area = width * depth
    assert courtyard * (ROW * W + (ROW - 1) * SEP) >= 150 * 2 * ROW and courtyard >= 15
    return {"cottages": 2 * ROW, "lot_ft": [width, depth], "lot_acres": area / ACRE_SF, "homes_an_acre": 2 * ROW * ACRE_SF / area,
            "courtyard_ft": courtyard, "private_yard_ft": yard}


LAYOUTS = {"tight": court(15.0, 0.0), "with yards": court(20.0, 10.0),
           "floor": {"homes_an_acre": ACRE_SF / 3630.0, "note": "Oregon's minimum density, one home per 3,630 sq ft"}}


def main():
    res = {"what": __doc__.split("\n")[0], "home": {"sq_ft": 1076, "footprint_ft": [W, D], "floors": 2},
           "oregon_minimums": {"cottages_a_cluster_max": 12, "average_footprint_sq_ft_max_over_15_ft": 900, "height_ft_max": 25,
                               "setback_ft": SET, "courtyard_sq_ft_a_cottage": 150, "courtyard_width_ft_min": 15,
                               "separation_ft_2021_code": SEP, "parking_min": 0, "minimum_density_sq_ft_a_home": 3630},
           "layouts": LAYOUTS, "runs": {}}
    five = json.load(open(os.path.join(OUT, "infill_norfolk_sweep_runs.json")))["f10"]
    runs = {"five floors": five}
    for name, L in LAYOUTS.items():
        fn = f"infill_norfolk_cottage_{name.replace(' ', '_')}.json"
        env = dict(os.environ, HOMES_ACRE=str(L["homes_an_acre"]), SWEEP="f10", SWEEP_OUT=fn)
        subprocess.run([sys.executable, os.path.join(HERE, "infill_norfolk.py"), "score"], env=env, check=True)
        runs[name] = json.load(open(os.path.join(OUT, fn)))["f10"]
    for name, r in runs.items():
        out = {}
        for step in ("nobody_moves_shops_and_parks_come_to_them", "plus_the_shops_the_density_keeps_open", "plus_public_things",
                     "plus_public_things_parks_until_none_are_short"):
            b = r[step]; m = b.get("moved", {})
            out[step] = {"pass": b["pass"], "pass_off_the_base": b["pass_off_the_base"], "moved_people": m.get("people"),
                         "homes": m.get("homes"), "acres_of_lots": m.get("acres_of_lots"), "share_of_the_lots": m.get("share_of_the_lots"),
                         "opened": b.get("opened"), "still_failing": b.get("still_failing")}
        res["runs"][name] = out
    json.dump(res, open(os.path.join(OUT, "cottage_courts.json"), "w"), indent=1)
    for name, out in res["runs"].items():
        b = out["plus_public_things_parks_until_none_are_short"]
        print(f"{name:12s} pass {b['pass']:.1%} (off base {b['pass_off_the_base']:.1%}); moved {b['moved_people'] or 0:,.0f}; "
              f"homes {b['homes'] or 0:,.0f} on {b['acres_of_lots'] or 0:,.0f} acres ({(b['share_of_the_lots'] or 0):.0%} of lots); "
              f"still {({k: round(v) for k, v in (b['still_failing'] or {}).items()})}")


if __name__ == "__main__":
    main()
