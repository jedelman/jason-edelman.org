"""Norfolk alone: frequent buses against moving people, in carbon.

Jason, 12-12: "You said frequent buses preserve neighborhoods. How frequent? And what's the relative carbon impact
tradeoff between running more buses and moving people if we're going to stay car free? How many people have to move
for car free to also be carbon neutral?" Then: "We should assume battery buses!" So the buses are battery-electric on
today's Virginia grid; diesel, what HRT runs now, is kept beside them for comparison.

For each bus frequency (every pattern at least every 60, 30, 20, 15, 10 or 7.5 minutes across its own span, reach.py's
FREQ rule), the infill path's movers (infill_norfolk_sweep.py, the Aim for 100 park rule as the layout uses) and the bus
hours on the part of HRT's timetable that runs in Norfolk (infill_norfolk_money.buses). Then, in tonnes of CO2:

  the buses      revenue hours (timetable x 1.288) x HRT's diesel per revenue hour in 2024 (NTD fuel and energy:
                 2,251,807 gallons; NTD metrics: 769,031 bus revenue hours) x EPA's 10.21 kg CO2 a gallon. Electric:
                 the median battery bus in NTD 2024 (2.66 kWh a mile, 18 agencies with over 200,000 battery miles)
                 x HRT's 11.50 bus miles a revenue hour (8,841,349 diesel miles) x EPA's eGRID 2023 factor for SRVC
                 (SERC Virginia/Carolina), 590.2 lb CO2 a MWh
  building       each mover's floor: the model's 40 m2 a person over 85% usable = 47.1 m2 gross, x the California
                 Carbon Report's multifamily embodied carbon (median 330 kg CO2e a m2, quartiles 300 and 410; 9
                 buildings, 60-year study period, so replacements over a life are in it)
  their homes    a person moving from a detached house to an apartment in a building of 5 or more, by EIA's RECS 2020
                 for the South (table CE2.4 fuel totals by housing type, CE1.4 members per household): electricity
                 at the SRVC factor, natural gas 53.06, propane 62.87, fuel oil 73.96 kg CO2 a million Btu (EPA)
  the cars       Norfolk's households x the climate study's yardstick (EPA 400 g a mile; a metro household's driving
                 about 10.1 t a year), and at 17,000 miles a household (the hours-for-the-car section): context only

    python3 scripts/infill_norfolk_carbon.py      # from data/, after infill_norfolk_sweep.py's runs and SWEEP score
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import infill_norfolk_money as M
import unsprawl as U

OUT = os.path.join(HERE, "..", "output")
LB = 0.45359237
DIESEL_KG_GAL = 10.21                           # EPA GHG Emission Factors Hub 2025, Table 2, diesel fuel
HRT_BUS_GAL, HRT_BUS_VRH, HRT_BUS_MI = 2_251_807, 769_031, 8_841_349      # NTD 2024, bus, directly operated
EBUS_KWH_MI = 2.66                              # NTD 2024 battery buses, median of 18 agencies
SRVC_KG_KWH = 590.2 * LB / 1000                 # eGRID SRVC total output, EPA hub 2025 Table 6
GAS, PROPANE, OIL = 53.06, 62.87, 73.96         # kg CO2 a million Btu, EPA hub 2025 Table 1
KWH_MMBTU = 293.071
M2_GROSS = 40.0 / 0.85                          # infill_norfolk.py: 40 m2 a person, 85% of floor usable
ECI = {"median": 330.0, "first_quartile": 300.0, "third_quartile": 410.0}   # kg CO2e a m2, multifamily
# RECS 2020, South: totals (trillion Btu) and housing units (million), CE2.4; household members from CE1.4's per-household
# over per-member site energy
RECS = {"detached": {"units": 30.29, "electricity": 1566, "gas": 749, "propane": 73, "oil": 23, "members": 79.6 / 30.8},
        "apartment_5_plus": {"units": 7.83, "electricity": 216, "gas": 38, "propane": 0, "oil": 0, "members": 32.5 / 17.2}}
CAR_T_HOUSEHOLD = (17_000 * 0.4 / 1000, 10.1)   # t CO2 a household a year: 17,000 miles x 400 g, and the climate study's 10.1
FREQS = {"today's buses": None, "every 60 minutes": ("f60", 3600), "every 30 minutes": ("f30", 1800),
         "every 20 minutes": ("f20", 1200), "every 15 minutes": ("f15", 900), "every 10 minutes": ("f10", 600),
         "every 7.5 minutes": ("f7", 450)}


def per_person(h, clean_grid=False):
    r = RECS[h]
    mm = {k: r[k] / r["units"] for k in ("electricity", "gas", "propane", "oil")}     # million Btu a household
    kg = (0 if clean_grid else mm["electricity"] * KWH_MMBTU * SRVC_KG_KWH) + mm["gas"] * GAS + mm["propane"] * PROPANE + mm["oil"] * OIL
    return kg / r["members"] / 1000


def main():
    I = json.load(open(os.path.join(OUT, "infill_norfolk.json")))
    S = json.load(open(os.path.join(OUT, "infill_norfolk_sweep_runs.json")))
    MN = json.load(open(os.path.join(OUT, "infill_norfolk_money.json")))
    H, _ = U.load_all()
    nf = U.city_grid(H) == U.CITY_ORDER.index("Norfolk")
    diesel_vrh = HRT_BUS_GAL / HRT_BUS_VRH * DIESEL_KG_GAL / 1000              # t a revenue hour
    miles_vrh = HRT_BUS_MI / HRT_BUS_VRH
    elec_vrh = miles_vrh * EBUS_KWH_MI * SRVC_KG_KWH / 1000
    save = {"todays_grid": per_person("detached") - per_person("apartment_5_plus"),
            "clean_grid_gas_still_burned": per_person("detached", True) - per_person("apartment_5_plus", True)}
    embodied = {k: M2_GROSS * v / 1000 for k, v in ECI.items()}                  # t a mover
    rows = {}
    for name, fk in FREQS.items():
        if fk is None:
            moved = I["todays_buses"]["plus_public_things_parks_until_none_are_short"]["moved"]["people"]
            hours = MN["buses"]["timetable_hours_a_year"]["now_nf"]
            short = I["todays_buses"]["plus_public_things"]["outside_the_ground_in_play_today"]
        else:
            key, f = fk
            M.FREQ = f
            hours = M.buses(H, nf)["timetable_hours_a_year"]["f15_nf"]         # "f15" is the module's name for FREQ
            b = S[key]["plus_public_things_parks_until_none_are_short"]
            moved = b["moved"]["people"]
            short = S[key]["plus_public_things"]["outside_the_ground_in_play_today"]
        vrh = hours * M.LAYOVER
        bus = {"diesel": vrh * diesel_vrh, "electric_todays_grid": vrh * elec_vrh}
        rows[name] = {"movers": moved, "revenue_hours_a_year_in_norfolk": vrh, "bus_cost_a_year": vrh * M.COST_H,
                      "bus_t_co2_a_year": bus,
                      "building_t_co2_once": {k: moved * v for k, v in embodied.items()},
                      "homes_t_co2_saved_a_year": {k: moved * v for k, v in save.items()},
                      # battery buses (Jason, 12-12); the diesel figure is kept for comparison
                      "movers_whose_home_savings_equal_the_buses": {k: bus["electric_todays_grid"] / v for k, v in save.items() if v > 0},
                      "movers_whose_home_savings_equal_the_buses_if_diesel": {k: bus["diesel"] / v for k, v in save.items() if v > 0},
                      "movers_who_already_reach_work_and_travel": short.get("of_them_with_work_and_travel"),
                      "movers_short_of": short.get("of_them_short_of_each")}
    base = rows["today's buses"]
    for name, r in rows.items():
        d_mov = base["movers"] - r["movers"]
        d_bus = r["bus_t_co2_a_year"]["diesel"] - base["bus_t_co2_a_year"]["diesel"]
        d_bus_e = r["bus_t_co2_a_year"]["electric_todays_grid"] - base["bus_t_co2_a_year"]["electric_todays_grid"]
        r["against_todays_buses"] = {
            "fewer_movers": d_mov, "building_avoided_t": d_mov * embodied["median"],
            "more_bus_t_a_year": {"diesel": d_bus, "electric_todays_grid": d_bus_e},
            "home_savings_forgone_t_a_year": d_mov * save["todays_grid"],
            "years_until_moving_more_is_lower_carbon": {
                "diesel": (d_mov * embodied["median"]) / (d_bus + d_mov * save["todays_grid"]) if d_mov > 0 else None,
                "electric_todays_grid": (d_mov * embodied["median"]) / (d_bus_e + d_mov * save["todays_grid"]) if d_mov > 0 else None,
                "electric_clean_grid_gas_still_burned": (d_mov * embodied["median"]) / (d_mov * save["clean_grid_gas_still_burned"]) if d_mov > 0 else None}}
    hh = MN["norfolk"]["households"]
    out = {"rules": {"buses": "battery-electric on today's grid (Jason, 12-12: \"We should assume battery buses!\"); diesel for comparison",
                     "diesel_t_co2_a_revenue_hour": diesel_vrh, "electric_t_co2_a_revenue_hour_todays_grid": elec_vrh,
                     "bus_miles_a_revenue_hour": miles_vrh, "gross_m2_a_mover": M2_GROSS, "building_t_co2_a_mover": embodied,
                     "home_t_co2_a_person_a_year": {"detached": per_person("detached"), "apartment_5_plus": per_person("apartment_5_plus"),
                                                    "detached_clean_grid": per_person("detached", True),
                                                    "apartment_5_plus_clean_grid": per_person("apartment_5_plus", True)},
                     "home_t_saved_a_mover_a_year": save,
                     "years_for_a_movers_home_savings_to_repay_their_building": {k: embodied["median"] / v for k, v in save.items()}},
           "frequencies": rows,
           "the_cars": {"households": hh, "cars": MN["norfolk"]["cars"],
                        "t_co2_a_year": [hh * t for t in CAR_T_HOUSEHOLD]}}
    json.dump(out, open(os.path.join(OUT, "infill_norfolk_carbon.json"), "w"), indent=1)
    R = out["rules"]
    print("per revenue hour: diesel", round(R["diesel_t_co2_a_revenue_hour"] * 1000, 1), "kg; electric", round(R["electric_t_co2_a_revenue_hour_todays_grid"] * 1000, 1), "kg")
    print("homes a person:", {k: round(v, 3) for k, v in R["home_t_co2_a_person_a_year"].items()}, "saved", {k: round(v, 3) for k, v in save.items()},
          "| building a mover", {k: round(v, 1) for k, v in embodied.items()}, "| payback", {k: round(v, 1) for k, v in R["years_for_a_movers_home_savings_to_repay_their_building"].items()})
    for name, r in rows.items():
        a = r["against_todays_buses"]
        print(f"{name:18s} movers {r['movers']:>8,.0f}  rev h {r['revenue_hours_a_year_in_norfolk']:>9,.0f}  ${r['bus_cost_a_year'] / 1e6:5.0f}M  battery buses {r['bus_t_co2_a_year']['electric_todays_grid']:>6,.0f} t"
              f" (diesel {r['bus_t_co2_a_year']['diesel']:>7,.0f})  building {r['building_t_co2_once']['median']:>9,.0f} t once  homes -{r['homes_t_co2_saved_a_year']['todays_grid']:>7,.0f} t/yr"
              f"  balance movers {r['movers_whose_home_savings_equal_the_buses']['todays_grid']:>7,.0f}  | vs today: fewer movers {a['fewer_movers']:>7,.0f},"
              f" years {({k: (round(v, 1) if v else None) for k, v in a['years_until_moving_more_is_lower_carbon'].items()})}")
    print("cars", {k: (round(v) if not isinstance(v, list) else [round(x) for x in v]) for k, v in out["the_cars"].items()})


if __name__ == "__main__":
    main()
