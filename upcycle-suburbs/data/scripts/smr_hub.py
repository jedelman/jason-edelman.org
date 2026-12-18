"""Upcycled in place: could a reactor industry carry the levels?

Jason, 12-18: "Might be time to re-examine that economic analysis we did with Hampton Roads as a global hub for Small
Modular Reactor manufacturing. It's connected to Upcycle the Suburbs - could that power a density shift in these
cities? Could a clean-nuclear economy connected to a deepwater port support 7M people?"

The levels are upcycle_in_place.py's. Seven million is the cottage level (6.6 million off the bases). The export jobs
each level is short come from upcycle_builders.py; the homes' added power from upcycle_utilities.py. This sets both
against a reactor industry. SRC names every outside figure; READ says whether we read it in the source's own text
(True) or only through a search summary (False). Arithmetic on them is ours.

  jobs   each level's export jobs short, in Newport News Shipbuildings (26,000 workers) and in DOE's estimate of the
         whole national workforce to manufacture, build and run 200 GW of new reactors by 2050 (375,000).
  power  each level's added home electricity in 300 MWe reactors at a 0.92 capacity factor (our assumption, near the
         US fleet's), priced at Darlington's four-unit budget and at its fourth unit, against the utilities
         section's offshore wind and four hours of storage. The same for the car charging that going car-free avoids.
  pace   the yearly growth each level needs over 30 and 50 years, against the region's own wartime rate (BLS Bulletin
         826, in upcycle_builders.py's sources) and Houston's in 2025.

From data/:  python3 -I scripts/smr_hub.py   -> output/smr_hub.json
"""
import json
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.dirname(HERE)

SRC = {
    "nns": "https://hii.com/what-we-do/divisions/newport-news-shipbuilding/",
    "doe_375k": "https://lwrs.inl.gov/content/uploads/11/2024/03/FactorsAffectingHiringRetainingNuclearWorkforce.pdf",
    "darlington": "https://world-nuclear-news.org/articles/what-is-the-budget-for-canadas-first-smr-project",
    "houston": "https://citypopulation.de/en/usa/metro/26420__houston_pasadena_the_",
}
READ = {"nns": False, "doe_375k": False, "darlington": True, "houston": False}

NNS_WORKERS = 26_000            # "26,000+ Employees"
US_NUCLEAR_WORKFORCE = 375_000  # DOE Liftoff 2023, as INL and ANS quote it: to manufacture, construct and operate 200 GW by 2050
DARLINGTON_USD = 15.1e9         # "CAD20.9 billion. That's USD15.1 billion", four BWRX-300s, interest and escalation in
DARLINGTON_W = 4 * 300e6        # "a 300 MWe water-cooled, natural circulation SMR"
UNIT4_USD = 2.9e9               # "CAD4.1 billion (USD2.9 billion) for the fourth unit"
UNIT_W = 300e6
CF = 0.92                       # our assumption
HOUSTON_GROWTH = 0.016          # 2024 to 2025, Census Vintage 2025
WAR = (310_324, 489_795, 3 + 7 / 12)  # civilians, April 1940 to November 1943 (BLS Bulletin 826)
COTTAGE_PEOPLE = 6_605_128      # upcycle_in_place.py, people off the bases at the cottage level


def main():
    b = json.load(open(os.path.join(DATA, "output", "upcycle_builders.json")))
    u = json.load(open(os.path.join(DATA, "output", "upcycle_utilities.json")))
    unit_twh = UNIT_W * CF * 8760 / 1e12
    cost_w = DARLINGTON_USD / DARLINGTON_W
    cvow_usd, cvow_mwh, cvow_w = 11.65e9, 9.5e6, 2.6e9  # as upcycle_utilities.py
    per_avg_w = {
        "darlington_four": DARLINGTON_USD / (DARLINGTON_W * CF),
        "darlington_fourth_unit": UNIT4_USD / (UNIT_W * CF),
        "cvow": cvow_usd / (cvow_mwh * 1e6 / 8760),
        "cvow_capacity_factor": cvow_mwh * 1e6 / 8760 / cvow_w,
    }
    levels = {}
    for k, v in b["levels"].items():
        p = u["levels"][k]["power"]
        twh = p["added_home_gwh"] / 1000
        units = twh / unit_twh
        levels[k] = {
            "added_people": v["added_people"],
            "export_jobs_short": v["export_jobs_short"],
            "newport_news_shipbuildings": v["export_jobs_short"] / NNS_WORKERS,
            "us_nuclear_workforces_200gw": v["export_jobs_short"] / US_NUCLEAR_WORKFORCE,
            "home_twh": twh,
            "reactors_300mw": units,
            "reactors_cost_darlington": units * UNIT_W * cost_w,
            "wind_and_storage_cost": p["cvow_build_cost"] + p["storage_4h_cost"],
            "reactors_avoided_if_car_free": p["ev_charging_avoided_gwh_if_car_free"] / 1000 / unit_twh,
        }
    today = b["today"]["residents"]
    pace = {f"{y}_years": (COTTAGE_PEOPLE / today) ** (1 / y) - 1 for y in (30, 50)}
    pace["wartime_1940_1943"] = (WAR[1] / WAR[0]) ** (1 / WAR[2]) - 1
    pace["years_at_houston_2025_rate"] = math.log(COTTAGE_PEOPLE / today) / math.log(1 + HOUSTON_GROWTH)

    print(f"{'level':10} {'export short':>12} {'NNS':>6} {'US 200 GW':>10} {'reactors':>9} {'Darlington $':>13} "
          f"{'wind+storage $':>15} {'car-free avoids':>16}")
    for k, r in levels.items():
        print(f"{k:10} {r['export_jobs_short']:>12,.0f} {r['newport_news_shipbuildings']:>6.1f} "
              f"{r['us_nuclear_workforces_200gw']:>10.2f} {r['reactors_300mw']:>9.1f} "
              f"{r['reactors_cost_darlington']/1e9:>12.1f}B {r['wind_and_storage_cost']/1e9:>14.1f}B "
              f"{r['reactors_avoided_if_car_free']:>16.1f}")
    print("per average watt:", {k: round(v, 2) for k, v in per_avg_w.items()})
    print("pace:", {k: round(v, 3) for k, v in pace.items()})

    out = {
        "what": "A reactor industry against the in-place levels: export jobs, home power, pace (Jason, 12-18).",
        "sources": SRC, "read_at_source": READ,
        "assumptions": {"capacity_factor": CF, "reactor_mwe": UNIT_W / 1e6},
        "one_reactor_twh_a_year": unit_twh,
        "usd_per_average_watt": per_avg_w,
        "levels": levels,
        "pace": pace,
    }
    json.dump(out, open(os.path.join(DATA, "output", "smr_hub.json"), "w"), indent=1)


if __name__ == "__main__":
    main()
