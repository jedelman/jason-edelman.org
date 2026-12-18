"""Upcycled in place: the water, sewer and power each level needs, what it costs, and how fast the region builds it.

Jason, 12-16: "Let's consider utility load - water/sewer and power (wind and solar!?) particularly. If we can do
microgrids so much the better. Let's look at cost and provisioning rate."

The levels are upcycle_in_place.py's (data/raw/inplace/levels.pkl): the same 100 m squares, the same people. For
each level this sets the people it adds against what the region's utilities have spare today, prices the rest at
the region's own recent projects, and counts what the roofs could give back. Every figure below was read in its
source (SRC); arithmetic on them is ours.

  water    added people x today's use a resident in their city (the regional plan's per-capita figures, which
           include businesses and losses), and, as a floor, x indoor use in a home alone (WRF 2016). Against the
           plan's spare supply, Southside and Peninsula apart. New supply priced at the region's own plants'
           cost a MGD, in today's dollars (CPI-U).
  sewer    added people x HRSD's billed flow a person served (and, as a ceiling, its treated flow a person)
           against the spare capacity of the six plants that serve the frame once Nansemond reaches 50 MGD and
           Boat Harbor closes. Added capacity priced at the Nansemond upgrade's cost a MGD (it includes nutrient
           work, so it is a ceiling). Pipes and pump stations aren't counted.
  power    added people x electricity a person by housing type (RECS 2020, South): apartments in buildings of
           five or more for centres and four floors, single-family attached for the rest (cottages, accessory
           homes). Against CVOW's output and Dominion's own forecast. Business load isn't counted.
  roofs    Norfolk's building footprints (raw/buildings.geojson) placed on the squares; elsewhere today's roof is
           Norfolk's median roof for a square of that many people. A square that gains people gets the roof of
           its new form if that is larger: four floors (40 m2 a person over 85% usable, on four floors) or
           cottages (540 sq ft on two floors for 2.5 people); accessory homes add none (a conservative call).
           Solar is NREL's own Norfolk estimate (Gagnon et al. 2016: 0.8 GW and 1,047 GWh a year) per square
           metre of Norfolk's measured roof, so it carries NREL's suitability rules and 16% modules.
  storage  four hours of a resident's average load, at NREL's 2024 cost for a four-hour battery.

From data/:  python3 -I scripts/upcycle_in_place.py prep   (once, for levels.pkl)
             python3 -I scripts/upcycle_utilities.py        -> output/upcycle_utilities.json
"""
import csv
import json
import math
import os
import pickle
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import twin  # noqa: E402

DATA = os.path.normpath(os.path.join(HERE, ".."))
RAW = os.path.join(DATA, "raw")
OUT = os.path.join(DATA, "output")
ROOF_CACHE = os.path.join(RAW, "inplace", "roof_norfolk.npy")
CITY = ["Newport News", "Hampton", "Suffolk", "Portsmouth", "Norfolk", "Chesapeake", "Virginia Beach", "Elsewhere"]
PENINSULA = ["Newport News", "Hampton"]
LIVED, COMMERCIAL = (2, 3), 4                       # unsprawl.py's classes: residential, mixed; commercial
FORM = {"centres": "apartments", "accessory": "attached", "enough": "attached", "cottages": "attached", "four": "apartments"}

# ---------- sources: each figure as its source gives it ----------
SRC = {
    "hrsd_acfr": "https://www.hrsd.com/sites/default/files/assets/HRSDBondsPDFs/ACFR/FY2026_ACFR.pdf",
    "hrsd_budget26": "https://prd-hrsd.virginiainteractive.org/sites/default/files/assets/Documents/pdfs/finance/Budget/FY2026AnnualBudget.pdf",
    "hrsd_nansemond": "https://www.hrsd.com/sites/default/files/assets/Documents/pdfs/cip/FY2027/12_Nansemond.pdf",
    "hrsd_swift_2022": "https://www.hrsd.com/index.php/news-release-july-21-2022",
    "hrpdc_2021": "https://www.hrpdcva.gov/DocumentCenter/View/6594",
    "hrpdc_2011_s7": "https://www.hrpdcva.gov/DocumentCenter/View/6738",
    "vb_gaston": "https://pu.virginiabeach.gov/lake-gaston-water-supply-pipeline",
    "whro_gaston": "https://www.whro.org/local-news/2021-06-16/tapping-gaston-a-water-pipeline-breathes-new-life-into-virginia-beach",
    "wrf_reu2016": "https://www.waterboards.ca.gov/waterrights/water_issues/programs/bay_delta/california_waterfix/exhibits/docs/NRDC_TBI_DOW/NRDC-10.pdf",
    "recs_ce14": "https://www.eia.gov/consumption/residential/data/2020/c&e/pdf/ce1.4.pdf",
    "recs_ce24": "https://www.eia.gov/consumption/residential/data/2020/c&e/pdf/ce2.4.pdf",
    "eia_table6": "https://www.eia.gov/electricity/sales_revenue_price/pdf/table_6.pdf",
    "doe_ev": "https://www.energy.gov/node/4832913",
    "dominion_irp26": "https://cdn-dominionenergy-prd-001.azureedge.net/-/media/content/about/our-company/irp/pdfs/2026-integrated-resource-plan-update.pdf",
    "dominion_pjm26": "https://www.pjm.com/-/media/DotCom/committees-groups/subcommittees/las/2026/20260929/20260929-item-5ai---dominion_energy.pdf",
    "dominion_q2_26": "https://s2.q4cdn.com/510812146/files/doc_financials/2026/q2/2026-07-31-DE-IR-2Q-2026-earnings-call-slides-vTCII.pdf",
    "dominion_cvow": "https://www.dominionenergy.com/about/delivering-energy/wind-power-projects/coastal-virginia-offshore-wind",
    "dominion_monopile_2024": "https://investors.dominionenergy.com/news/press-release-details/2024/Dominion-Energy-Achieves-Another-Major-Milestone-for-Coastal-Virginia-Offshore-Wind-with-Installation-of-the-First-Monopile-Foundation/default.aspx",
    "pvwatts": "https://developer.nlr.gov/api/pvwatts/v8.json (Norfolk 36.8508, -76.2859; 1 kW DC, fixed roof mount, south, 14% losses)",
    "gagnon_2016": "https://docs.nlr.gov/docs/fy16osti/65298.pdf",
    "lbnl_2026": "https://eta-publications.lbl.gov/sites/default/files/2026-08/distributed_solar_storage-2026_data_update_final.pdf",
    "atb_2025": "https://atb.nlr.gov/electricity/2025/",
    "eia_va_profile": "https://www.eia.gov/electricity/state/xls/SEP%20Tables%20for%20VA.xlsx",
    "nrel_storage_2025": "https://docs.nlr.gov/docs/fy25osti/93281.pdf",
    "va_56_585_5": "https://law.lis.virginia.gov/vacode/title56/chapter23/section56-585.5/",
    "va_56_594_3": "https://law.lis.virginia.gov/vacode/title56/chapter23/section56-594.3/",
    "va_56_594": "https://law.lis.virginia.gov/vacode/title56/chapter23/section56-594/",
    "va_56_585_1_16": "https://law.lis.virginia.gov/vacode/title56/chapter23/section56-585.1:16/",
    "va_2026_ch997": "https://law.lis.virginia.gov/uncodifiedacts/2026/session1/chapter997/",
    "ameresco_2021": "https://www.ameresco.com/u-s-navy-partners-with-ameresco-for-173-million-cleantech-energy-project-at-norfolk-naval-shipyard",
}

# HRSD, FY2026 ACFR: rated capacity and FY2026 average flow (MGD) of the major plants that serve the frame
PLANTS = {  # capacity, flow FY2026
    "Army Base": (18.0, 8.9), "Atlantic": (54.0, 44.1), "Virginia Initiative": (40.0, 25.5),
    "Nansemond": (30.0, 16.1), "Boat Harbor": (25.0, 10.7), "James River": (20.0, 11.8)}
NANSEMOND_AFTER, BOAT_HARBOR_AFTER = 50.0, 0.0      # "upgrade from 30 MGD to 50 MG rated design flow ... to allow closure of the Boat Harbor Treatment Plant in 2026"
HRSD_TREATED, HRSD_BILLED, HRSD_SERVED = 137.2, 111.0, 1.9e6   # ACFR FY2026 flows; budget: "about 1.9 million in 2025"
NANSEMOND_COST, NANSEMOND_MGD = 321_143_132, 20.0  # NP013820 est. program cost; preplanning 04/01/2020, closeout 02/01/2027
NANSEMOND_YEARS = (2027 + 1 / 12) - (2020 + 3 / 12)
SWIFT = {"mgd": 100, "full_by": 2032, "invest_by_2032": 1.1e9, "research_centre_opened": 2018}

# HRPDC, Updates to Water Supply Plan (March 2021, 2018 data): 2020 columns of the 2018 update, MGD
WATER = {"Southside": {"supply": 194.6, "demand": 91.9}, "Peninsula": {"supply": 74.8, "demand": 46.4}}
WATER_2040 = {"Southside": {"supply": 190.4, "demand": 100.7}, "Peninsula": {"supply": 74.8, "demand": 50.7}}
GPCD = {"Norfolk": 88, "Virginia Beach": 70, "Chesapeake": 70.79, "Portsmouth": 118, "Suffolk": 75,
        "Newport News": 93, "Hampton": 93}         # per-capita use; Hampton is served by Newport News Waterworks
INDOOR_GPCD = 58.6                                  # WRF REU2016, single-family homes, indoor
# HRPDC 2011 plan, section 7, Table 7-1: (year, MGD, constructed cost $M nominal); ranges as the table gives them
NEW_SUPPLY = {"Lee Hall brackish RO (Newport News)": (1990, 5.7, (16.0, 17.0)),
              "Northwest River RO (Chesapeake)": (1994, 14.0, (44.1, 44.1)),
              "Suffolk plant expansion (EDR)": (2008, 6.25, (42.0, 42.0)),
              "King William Reservoir (discontinued 2009)": (2011, 20.0, (170.0, 170.0))}
GASTON = {"mgd": 60, "authorized": 1982, "first_water": 1997}

# RECS 2020, South: kWh a household using electricity (CE2.4) and members a household (CE1.4: site energy a
# household / a member)
RECS = {"detached": (15_150, 79.6 / 30.8), "attached": (10_312, 54.1 / 23.2), "apartments": (8_068, 32.5 / 17.2)}
DOMINION_RES = (28_742_267e3, 2_383_548)            # EIA 2024 table 6: Virginia residential kWh, customers
EV_KWH_HOUSEHOLD = 2_363                            # DOE: an EV-owning household's charging, 2020
IRP = {"sales_gwh": {"2024": {"residential": 30_308, "commercial": 45_684, "total": 94_455},
                     "2046": {"residential": 32_677, "commercial": 150_930, "total": 201_475}},
       "peak_mw": {"2025": 18_940, "2035": 23_647, "2046": 30_913}, "ev_gwh_2046": 8_358,
       "data_centres_mw": {"2027": 5_075, "2035": 12_548, "2046": 18_890}}
CVOW = {"gw": 2.6, "turbines": 176, "mwh_year": 9.5e6, "budget": 11.65e9, "lcoe_mwh": 83,
        "first_monopile": "May 2024", "first_power": "March 2026", "last_turbine": "end of 2027",
        "lease_further_gw": (2.1, 4.0), "vcea_offshore_mw_max": 5_200}
PVWATTS = {"tilt_20": 1434.4, "tilt_10": 1365.7, "tilt_5": 1317.2, "tilt_30": 1465.7}   # kWh AC a kW DC a year
GAGNON_NORFOLK = (0.8e6, 1_047e6)                  # kW, kWh a year: NREL's rooftop technical potential for Norfolk
GAGNON_NORFOLK_SHARE = 0.35                         # of the city's estimated consumption
SOLAR_W = {"residential_lbnl_2025": 3.6, "small_nonres_lbnl_2025": 3.1, "large_nonres_lbnl_2025": 2.4,
           "residential_atb_2024": 3.15, "commercial_atb_2024": 1.66, "utility_atb_2024_ac": 1.49}
VA_SOLAR_ADDED_MW = {2020: 679.4, 2021: 888.1, 2022: 647.7, 2023: 815.6, 2024: 998.9}
BATTERY_KWH = 334                                   # 2024$, four-hour system
FOUR_M2_PERSON = 40.0 / 0.85 / 4                    # roof a person at four floors
COTTAGE_M2_PERSON = 540 * 0.09290304 / 2.5          # roof a person in a two-floor cottage


def cpi():
    rows = list(csv.reader(open(os.path.join(RAW, "flows", "fred", "CPIAUCSL.csv"))))[1:]
    by = {}
    for d, v in rows:
        if v not in ("", "."):
            by.setdefault(int(d[:4]), []).append(float(v))
    return {y: sum(v) / len(v) for y, v in by.items()}


def roofs_norfolk(G):
    """Roof area (m2) on each square from Norfolk's building footprints, by each footprint's centroid."""
    if os.path.exists(ROOF_CACHE):
        return np.load(ROOF_CACHE)
    f = G["f"]
    kx = 111.32 * math.cos(math.radians(f["lat0"]))
    roof = np.zeros(G["pop"].shape)
    for ft in json.load(open(os.path.join(RAW, "buildings.geojson")))["features"]:
        g = ft["geometry"]
        for P in ([g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]):
            ring = np.array(P[0])
            x = (ring[:, 0] - f["lon0"]) * kx * 1000
            y = (ring[:, 1] - f["lat0"]) * twin.KY * 1000
            a = 0.5 * abs(np.dot(x[:-1], y[1:]) - np.dot(x[1:], y[:-1]))
            j = int((x.mean() / 1000 + twin.W_KM / 2) / twin.CELL_KM)
            i = int((twin.H_KM / 2 - y.mean() / 1000) / twin.CELL_KM)
            if 0 <= i < roof.shape[0] and 0 <= j < roof.shape[1]:
                roof[i, j] += a
    np.save(ROOF_CACHE, roof)
    return roof


def roofs_today(G, roofN):
    """Today's roof on lived and commercial squares: Norfolk measured; elsewhere Norfolk's median for a square of
    that many people (lived) or Norfolk's median commercial square."""
    pop, c, city = G["pop"], G["c"], G["city"]
    nor = city == CITY.index("Norfolk")
    lived, com = np.isin(c, LIVED), c == COMMERCIAL
    edges = np.array([0, 5, 10, 15, 20, 30, 40, 60, 80, 120, 200, 1e9])
    b = np.clip(np.digitize(pop, edges) - 1, 0, len(edges) - 2)
    med = np.array([np.median(roofN[nor & lived & (b == k) & (pop > 0.5)]) for k in range(len(edges) - 1)])
    r = np.where(lived & (pop > 0.5), med[b], 0.0)
    r = np.where(com, np.median(roofN[nor & com]), r)
    r = np.where(nor & (lived | com), roofN, r)
    curve = {f"{edges[k]:g}-{edges[k + 1]:g}": round(float(med[k])) for k in range(len(edges) - 1)}
    return r, curve


def roofs_level(key, P, pop0, r0, c):
    if key == "today":
        return r0
    r, gain, com = r0.copy(), P > pop0 + 0.5, c == COMMERCIAL
    m = gain & com
    r[m] = np.maximum(r0[m], P[m] * FOUR_M2_PERSON)
    if key in ("centres", "accessory"):
        return r
    per = FOUR_M2_PERSON if key == "four" else COTTAGE_M2_PERSON
    m = gain & ~com
    r[m] = np.maximum(r0[m], P[m] * per)
    return r


def kwh_person(kind):
    kwh, members = RECS[kind]
    return kwh / members


def main():
    G = pickle.load(open(os.path.join(RAW, "inplace", "grid.pkl"), "rb"))
    L = pickle.load(open(os.path.join(RAW, "inplace", "levels.pkl"), "rb"))
    CPI = cpi()
    now = max(CPI)
    pop0, c, city = L["today"], G["c"], G["city"]
    roofN = roofs_norfolk(G)
    nor = city == CITY.index("Norfolk")
    roof_norfolk_m2 = float(roofN[nor].sum())
    w_m2 = GAGNON_NORFOLK[0] * 1000 / roof_norfolk_m2       # W of NREL's rooftop potential a m2 of measured roof
    kwh_kw = GAGNON_NORFOLK[1] / GAGNON_NORFOLK[0]
    r0, curve = roofs_today(G, roofN)
    pen = np.isin(city, [CITY.index(x) for x in PENINSULA])

    # spare today
    cap_after = {k: v[0] for k, v in PLANTS.items()}
    cap_after["Nansemond"], cap_after["Boat Harbor"] = NANSEMOND_AFTER, BOAT_HARBOR_AFTER
    sewer_cap, sewer_flow = sum(cap_after.values()), sum(v[1] for v in PLANTS.values())
    sewer_spare = sewer_cap - sewer_flow
    sewer_gpcd = {"billed": HRSD_BILLED * 1e6 / HRSD_SERVED, "treated": HRSD_TREATED * 1e6 / HRSD_SERVED}
    water_spare = {k: v["supply"] - v["demand"] for k, v in WATER.items()}
    supply_cost = {k: [x * 1e6 / mgd * CPI[now] / CPI[y] for x in rng] for k, (y, mgd, rng) in NEW_SUPPLY.items()}
    sc = [v for r in supply_cost.values() for v in r]
    supply_mgd_cost = (min(sc), max(sc))
    sewer_mgd_cost = NANSEMOND_COST / NANSEMOND_MGD
    gaston_rate = GASTON["mgd"] / (GASTON["first_water"] - GASTON["authorized"])
    nansemond_rate = NANSEMOND_MGD / NANSEMOND_YEARS
    cvow_cost_w = CVOW["budget"] / (CVOW["gw"] * 1e9)
    va_solar_rate = float(np.mean(list(VA_SOLAR_ADDED_MW.values())))

    levels = {}
    for k, P in L.items():
        add = P - pop0
        added = float(add.sum())
        a_pen, a_south = float(add[pen].sum()), float(add[~pen].sum())
        wat = {"Peninsula": sum(float(add[city == CITY.index(x)].sum()) * GPCD[x] for x in PENINSULA) / 1e6}
        wat["Southside"] = sum(float(add[city == CITY.index(x)].sum()) * g for x, g in GPCD.items() if x not in PENINSULA) / 1e6
        wat_in = {"Peninsula": a_pen * INDOOR_GPCD / 1e6, "Southside": a_south * INDOOR_GPCD / 1e6}
        short = {s: max(0.0, wat[s] - water_spare[s]) for s in wat}
        short_in = {s: max(0.0, wat_in[s] - water_spare[s]) for s in wat}
        sew = {b: added * g / 1e6 for b, g in sewer_gpcd.items()}
        sew_short = {b: max(0.0, v - sewer_spare) for b, v in sew.items()}
        kind = FORM.get(k)
        kwh_new = added * kwh_person(kind) if kind else 0.0
        roof = roofs_level(k, P, pop0, r0, c)
        roof_m2 = float(roof.sum())
        solar_kw = roof_m2 * w_m2 / 1000
        solar_kwh = solar_kw * kwh_kw
        load_today = float(pop0.sum()) * kwh_person("detached")      # today's homes as detached houses: a ceiling
        load = load_today + kwh_new
        hh_new = added / RECS[kind][1] if kind else 0.0
        levels[k] = {
            "people": float(P.sum()), "added": added, "added_peninsula": a_pen, "added_southside": a_south,
            "water": {
                "added_mgd_at_todays_use": wat, "added_mgd_indoor_homes_only": wat_in,
                "short_mgd_at_todays_use": short, "short_mgd_indoor": short_in,
                "new_supply_cost_at_todays_use": [sum(short.values()) * x for x in supply_mgd_cost],
                "lake_gastons_at_todays_use": sum(short.values()) / GASTON["mgd"],
                "years_at_lake_gaston_pace": sum(short.values()) / gaston_rate},
            "sewer": {
                "added_mgd": sew, "short_mgd": sew_short,
                "plant_cost_billed_rate": sew_short["billed"] * sewer_mgd_cost,
                "nansemond_upgrades_billed_rate": sew_short["billed"] / NANSEMOND_MGD,
                "years_at_nansemond_pace_one_at_a_time": sew_short["billed"] / nansemond_rate},
            "power": {
                "form": kind, "kwh_a_person": kwh_person(kind) if kind else None,
                "added_home_gwh": kwh_new / 1e6, "cvows": kwh_new / 1e3 / CVOW["mwh_year"],
                "cvow_build_cost": kwh_new / 1e3 / CVOW["mwh_year"] * CVOW["budget"],
                "share_of_dominion_commercial_growth_2024_2046": kwh_new / 1e6 / (
                    IRP["sales_gwh"]["2046"]["commercial"] - IRP["sales_gwh"]["2024"]["commercial"]),
                "added_households": hh_new, "ev_charging_avoided_gwh_if_car_free": hh_new * EV_KWH_HOUSEHOLD / 1e6,
                "storage_4h_kwh": kwh_new / 8760 * 4, "storage_4h_cost": kwh_new / 8760 * 4 * BATTERY_KWH},
            "roofs": {
                "m2": roof_m2, "m2_a_person": roof_m2 / float(P.sum()), "solar_mw": solar_kw / 1000,
                "solar_gwh": solar_kwh / 1e6, "home_load_gwh_ceiling": load / 1e6,
                "solar_share_of_home_load": solar_kwh / load},
        }

    # a square, by form: its own roof against its own homes
    def square(people, roof_m2, kind):
        kwh = people * kwh_person(kind)
        s = roof_m2 * w_m2 / 1000 * kwh_kw
        return {"people": people, "roof_m2": roof_m2, "load_mwh": kwh / 1000, "solar_mwh": s / 1000, "share": s / kwh,
                "storage_4h_kwh": kwh / 8760 * 4, "storage_4h_cost": kwh / 8760 * 4 * BATTERY_KWH}

    nor_lived = nor & np.isin(c, LIVED) & (pop0 > 0.5)
    med_pop = float(np.median(pop0[nor_lived]))
    squares = {
        "houses (Norfolk's median lived square)": square(med_pop, float(np.median(roofN[nor_lived])), "detached"),
        "cottage court square": square(124.0, 124.0 * COTTAGE_M2_PERSON, "attached"),
        "four-floor square": square(285.0, 285.0 * FOUR_M2_PERSON, "apartments")}

    res = {
        "what": __doc__.split("\n")[0], "rules": __doc__, "sources": SRC,
        "spare_today": {
            "sewer": {"plants_after_nansemond_and_boat_harbor_mgd": cap_after, "capacity_mgd": sewer_cap,
                      "flow_fy2026_mgd": sewer_flow, "spare_mgd": sewer_spare, "gpcd_served": sewer_gpcd,
                      "people_it_fits": {b: sewer_spare * 1e6 / g for b, g in sewer_gpcd.items()}},
            "water": {"supply_demand_2020_mgd": WATER, "spare_mgd": water_spare, "plan_2040": WATER_2040,
                      "gpcd_by_city": GPCD, "indoor_gpcd": INDOOR_GPCD}},
        "unit_costs_today": {
            "cpi_year": now, "new_supply_a_mgd": supply_cost, "new_supply_a_mgd_range": supply_mgd_cost,
            "sewer_a_mgd_nansemond": sewer_mgd_cost, "cvow_a_watt": cvow_cost_w, "solar_a_watt": SOLAR_W,
            "battery_a_kwh_4h": BATTERY_KWH},
        "pace": {
            "lake_gaston_mgd_a_year": gaston_rate, "nansemond_mgd_a_year": nansemond_rate,
            "nansemond_years": NANSEMOND_YEARS, "swift": SWIFT, "virginia_utility_solar_added_mw_a_year": VA_SOLAR_ADDED_MW,
            "virginia_utility_solar_mean_mw_a_year": va_solar_rate,
            "virginia_utility_solar_gwh_a_year_at_norfolk_yield": va_solar_rate * PVWATTS["tilt_20"] / 1000,
            "cvow": CVOW, "dominion_irp_2026": IRP},
        "electricity_a_person_kwh": {k: kwh_person(k) for k in RECS},
        "dominion_kwh_a_residential_customer": DOMINION_RES[0] / DOMINION_RES[1],
        "solar": {"norfolk_roof_measured_m2": roof_norfolk_m2, "nrel_norfolk_kw": GAGNON_NORFOLK[0],
                  "w_a_m2_of_roof": w_m2, "kwh_a_kw": kwh_kw, "pvwatts_kwh_a_kw": PVWATTS,
                  "nrel_norfolk_share_of_consumption": GAGNON_NORFOLK_SHARE, "roof_curve_m2_a_square": curve},
        "squares": squares, "levels": levels,
    }
    os.makedirs(OUT, exist_ok=True)
    json.dump(res, open(os.path.join(OUT, "upcycle_utilities.json"), "w"), indent=1, default=float)

    print(f"sewer spare {sewer_spare:.1f} MGD ({sewer_flow:.1f} of {sewer_cap:.1f}); fits {sewer_spare*1e6/sewer_gpcd['billed']/1e6:.2f}M at billed rate")
    print(f"water spare {water_spare}; supply $/MGD today {supply_mgd_cost[0]/1e6:.1f}-{supply_mgd_cost[1]/1e6:.1f}M; sewer $/MGD {sewer_mgd_cost/1e6:.1f}M")
    print(f"solar {w_m2:.1f} W a m2 of roof, {kwh_kw:.0f} kWh a kW; Norfolk roof {roof_norfolk_m2/1e6:.2f} km2")
    for k, v in levels.items():
        w, s, p, r = v["water"], v["sewer"], v["power"], v["roofs"]
        print(f"{k:9s} +{v['added']/1e6:5.2f}M | water +{sum(w['added_mgd_at_todays_use'].values()):6.1f} (indoor {sum(w['added_mgd_indoor_homes_only'].values()):5.1f}) short {sum(w['short_mgd_at_todays_use'].values()):6.1f} "
              f"${w['new_supply_cost_at_todays_use'][0]/1e9:4.1f}-{w['new_supply_cost_at_todays_use'][1]/1e9:4.1f}B {w['years_at_lake_gaston_pace']:5.0f}y | "
              f"sewer +{s['added_mgd']['billed']:6.1f} short {s['short_mgd']['billed']:6.1f} ${s['plant_cost_billed_rate']/1e9:4.1f}B | "
              f"power +{p['added_home_gwh']:7.0f} GWh = {p['cvows']:4.2f} CVOW, {p['share_of_dominion_commercial_growth_2024_2046']:.0%} of DC growth, EV avoided {p['ev_charging_avoided_gwh_if_car_free']:5.0f} GWh | "
              f"roof {r['m2_a_person']:5.1f} m2/p solar {r['solar_gwh']:6.0f} GWh = {r['solar_share_of_home_load']:.0%} of home load")
    for k, v in squares.items():
        print(f"  {k}: {v['people']:.0f} people, roof {v['roof_m2']:.0f} m2, load {v['load_mwh']:.0f} MWh, solar {v['solar_mwh']:.0f} MWh = {v['share']:.0%}; battery {v['storage_4h_kwh']:.0f} kWh ${v['storage_4h_cost']:,.0f}")


if __name__ == "__main__":
    main()
