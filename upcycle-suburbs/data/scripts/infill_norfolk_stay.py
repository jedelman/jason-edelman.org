"""Norfolk, nobody moves: buses every 10 minutes, the shops today's density keeps open, and what follows.

Jason, 12-12: "So, nobody moves? No change in density? But we're still car independent? What do our second order
effects look like in this case? Better shops? More green and public spaces? And what does 147M look like against the
rest of the city budget?"

Reads what the model already wrote and measured; adds no new data except the FY2027 budget lines below.
  - The case: infill_norfolk_sweep_runs.json, key f10, step "nobody_moves_shops_and_parks_come_to_them" (every route at
    least every 10 minutes; the groceries, pharmacies and clinics today's density keeps open; library branches; pocket
    parks; nobody moves).
  - Job reach: reach.py's j45 (jobs within 45 minutes, weekday 7:30) for Norfolk's 400 m cells, today's buses
    (today.json) against every 10 minutes (todayf10.json), weighted by the people the router counts in each cell.
  - Cars: the car study's Norfolk slopes (README, "A car fewer"): across jobs within 45 minutes by transit from 6,276 to
    41,684, -0.048 cars a household [-0.09, -0.004] and +3.6 points carless [2.1, 5.2]; applied per log unit.
    Shops within a walk moved neither, so the shops that open add nothing to it here.
  - Money: a Norfolk car at what its household spends a car a year by tenure (car_cost.py via the money model:
    CEX 2025, renters' cars $7,446, owners' $6,143), AAA's new car ($10,992) as the high case; per household unless
    a key says otherwise (Jason, 12-18). And the household dollar (CBP 2022 over BEA 2022): 11.6 local jobs a
    million dollars eating out, 2.6 on cars.
  - Bus cost: infill_norfolk_carbon.json (Norfolk's share of service hours, battery buses).
  - The city's FY2027 adopted budget (City of Norfolk, read in the document's text): general fund and department
    totals, and the payments to Hampton Roads Transit.

From data/:
    python3 scripts/infill_norfolk_stay.py        # -> output/infill_norfolk_stay.json
"""
import json
import math
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.dirname(HERE)
OUT = os.path.join(DATA, "output")
RU = os.path.join(OUT, "reach_u")
sys.path.insert(0, HERE)
import unsprawl as U                                           # noqa: E402

AGG = 4
JOBS = 25000
# the car study's slopes, per log unit of jobs within 45 minutes by transit (README, "A car fewer")
IQR = math.log(41684 / 6276)
CARS_PER_LOG = {"central": -0.048 / IQR, "low": -0.004 / IQR, "high": -0.09 / IQR}
CARLESS_PER_LOG = {"central": 0.036 / IQR, "low": 0.021 / IQR, "high": 0.052 / IQR}
JOBS_PER_M = {"eating out": 11.6, "cars": 2.6}
# City of Norfolk, FY2027 Adopted Budget (adopted column)
BUDGET = {
    "general_fund": 1_242_443_323,
    "all_operating_funds": 1_635_697_306,
    "police": 100_334_451,
    "fire_rescue": 72_114_846,
    "public_works": 25_587_274,
    "transportation": 13_736_311,
    "parks_and_recreation": 27_899_636,
    "libraries": 12_762_651,
    "debt_service": 114_211_305,
    "norfolk_public_schools": 465_847_110,
    "hrt": {"regular bus service": 10_034_158, "light rail service": 8_295_672, "paratransit": 3_495_167,
            "advanced capital contribution": 729_670, "ferry service": 335_132, "commission expense": 232_497},
}


def main():
    sw = json.load(open(os.path.join(OUT, "infill_norfolk_sweep_runs.json")))
    case = sw["f10"]["nobody_moves_shops_and_parks_come_to_them"]
    carbon = json.load(open(os.path.join(OUT, "infill_norfolk_carbon.json")))
    money = json.load(open(os.path.join(OUT, "infill_norfolk_money.json")))
    households, cars = money["norfolk"]["households"], money["norfolk"]["cars"]
    car = money["norfolk"]["a_car_a_year"]["norfolk_blend"]        # a Norfolk car a year, renters' and owners' at their rates
    new_car = money["norfolk"]["at_a_new_cars_cost"]["a_car_a_year"]
    on_cars = money["norfolk"]["car_spending_a_household_a_year"]["all"]   # a Norfolk household a year on its cars

    # Norfolk's 400 m cells: more than half their 100 m squares in Norfolk
    H, _ = U.load_all()
    nf = (U.city_grid(H) == U.CITY_ORDER.index("Norfolk")).astype(float)
    ny, nx = nf.shape
    share = nf[: ny // AGG * AGG, : nx // AGG * AGG].reshape(ny // AGG, AGG, nx // AGG, AGG).mean((1, 3))
    runs = {k: {o["id"]: o for o in json.load(open(os.path.join(RU, f"today{k}.json")))["bg"]} for k in ("", "f10")}
    ids = [i for i in runs[""] if i in runs["f10"] and share[tuple(int(v) for v in i.split("_"))] > 0.5]
    pop = np.array([runs[""][i]["pop"] for i in ids])
    j0 = np.array([runs[""][i]["j45"] for i in ids], float)
    j1 = np.array([runs["f10"][i]["j45"] for i in ids], float)
    w = pop / pop.sum()

    def wq(x, q):
        o = np.argsort(x)
        return float(np.interp(q, np.cumsum(w[o]) - w[o] / 2, x[o]))

    dlog = np.log(np.maximum(j1, 1) / np.maximum(j0, 1))
    mean_dlog = float((w * dlog).sum())
    shed = {k: -v * mean_dlog * households for k, v in CARS_PER_LOG.items()}
    carless = {k: v * mean_dlog * households for k, v in CARLESS_PER_LOG.items()}
    freed = {k: v * car for k, v in shed.items()}
    freed_new = {k: v * new_car for k, v in shed.items()}
    jobs = {k: v / 1e6 * (JOBS_PER_M["eating out"] - JOBS_PER_M["cars"]) for k, v in freed.items()}

    bus = {k: carbon["frequencies"][k]["bus_cost_a_year"] for k in ("today's buses", "every 10 minutes")}
    added = bus["every 10 minutes"] - bus["today's buses"]
    hrt = sum(BUDGET["hrt"].values())
    against = {k: added / v for k, v in BUDGET.items() if isinstance(v, (int, float))}

    out = {
        "what": "Norfolk with every route at least every 10 minutes and nobody moving",
        "the_case": {"pass": case["pass"], "pass_off_the_base": case["pass_off_the_base"], "opened": case["opened"],
                     "pocket_parks": case["pocket_parks"], "pocket_park_acres": case["pocket_park_acres"],
                     "still_failing": case["still_failing"]},
        "pass_with_buses_alone": sw["f10"]["today"]["pass"],
        "job_reach": {"cells": len(ids), "people": float(pop.sum()),
                      "median_j45": {"today": wq(j0, 0.5), "every_10_minutes": wq(j1, 0.5)},
                      "share_with_25000": {"today": float((w * (j0 >= JOBS)).sum()), "every_10_minutes": float((w * (j1 >= JOBS)).sum())},
                      "mean_log_change": mean_dlog, "as_a_share_of_the_car_studys_range": mean_dlog / IQR},
        "cars": {"households": households, "cars": cars, "fewer_cars": shed, "more_carless_households": carless,
                 "share_of_cars": {k: v / cars for k, v in shed.items()}},
        "money": {"car_spending_freed_a_year": freed, "at_a_new_cars_cost": freed_new,
                  "a_car_a_year": car, "a_new_car_a_year": new_car, "net_local_jobs_if_spent_as_eating_out": jobs},
        "buses": {"cost_a_year": bus, "added": added, "added_a_household": added / households,
                  "share_of_a_households_car_spending": added / households / on_cars,
                  "a_household_on_its_cars_a_year": on_cars,
                  "cars_whose_cost_it_equals": added / car, "cars_whose_cost_it_equals_at_a_new_cars_cost": added / new_car},
        "budget_fy2027": dict(BUDGET, hrt_total=hrt),
        "added_against": dict(against, hrt_total=added / hrt,
                              norfolk_households_car_spending=added / (households * on_cars)),
    }
    json.dump(out, open(os.path.join(OUT, "infill_norfolk_stay.json"), "w"), indent=1)
    print(json.dumps({k: out[k] for k in ("pass_with_buses_alone", "job_reach", "cars", "money", "buses")}, indent=1))
    print({k: round(v, 3) for k, v in out["added_against"].items()})


if __name__ == "__main__":
    main()
