"""Marohn's measure, per civic league: feet of city sewer main per home, beside feet of street per home, with the
pipe's age and material. The pipe is what a city has to replace under each foot of street; the tax bill doesn't
show it because Norfolk's sewers are paid for by rates.

Reads data/raw/ (fetch_norfolk.py, analyze_norfolk.py), writes data/output/norfolk_pipes.csv and
data/output/norfolk_pipes_eras.json.

    python3 data/scripts/analyze_pipes.py

Counted: gravity and force mains the city owns or maintains, in service. Not counted: laterals (each house's own
line to the main), HRSD's regional interceptors, and water mains and storm drains, which aren't in the city's public
map services.
"""
import collections
import datetime
import json
import os
import warnings

import pandas as pd
from pyproj import Transformer
from shapely import STRtree
from shapely.geometry import shape
from shapely.ops import transform

warnings.filterwarnings("ignore", category=DeprecationWarning)
HERE = os.path.dirname(__file__)
RAW = os.path.join(HERE, "../raw")
OUT = os.path.join(HERE, "../output")
TO_FT = Transformer.from_crs(4326, 2284, always_xy=True).transform
IN_SERVICE = {2, 3, 6}                     # In Service; Proposed and In Service; In Service and Planned Removal
CITY = {"CON", "PRIVCON", "AIRCON"}        # City of Norfolk; private or airport, city maintained
ERAS = ["pre-1930", "1930–45", "1946–70", "1971+"]
# Replacement cost per foot of main, 2013 dollars, from HRSD's regionalization study (Brown and Caldwell, Comparative
# Analysis Report, rev. Aug 2013, Tables 2-11 and 2-12): $240 for 6- and 8-inch gravity mains, then $32.50 per inch of
# diameter for gravity and force mains alike (10" $325 ... 42" $1,365). Includes public laterals, manholes, pavement
# cutting and repair, bypass pumping and traffic control; excludes the study's 15% engineering and 15% contingency.
def cost_per_ft(dia):
    return 240.0 if dia is None or dia <= 8 else 32.5 * dia


# Resurfacing: Norfolk Public Works, Pavement Management page (norfolk.gov/3456): "$120,000 per lane-mile", asphalt
# "typical service life of 8 to 12 years", "over 2,186 lane-miles". Two lanes per street here, so a floor.
RESURFACE_PER_LANE_MILE = 120_000
RESURFACE_LIFE = (8, 12)
LANE_MILES = 2186


def era(y):
    if pd.isna(y):
        return None
    return "pre-1930" if y < 1930 else "1930–45" if y < 1946 else "1946–70" if y < 1971 else "1971+"


def main():
    leagues = [(f["properties"]["LEAGUE"].strip(), transform(TO_FT, shape(f["geometry"])).buffer(0))
               for f in json.load(open(os.path.join(RAW, "civic_leagues.geojson")))["features"]]
    names = [n for n, _ in leagues]
    geoms = [g for _, g in leagues]
    tree = STRtree(geoms)

    ft = collections.defaultdict(float)
    value = collections.defaultdict(float)     # replacement value of the mains, 2013 dollars
    old = collections.defaultdict(float)       # feet of vitrified clay or clay tile, and of cast iron
    dated = collections.defaultdict(float)     # feet with an install year
    year_ft = collections.defaultdict(float)   # install year x feet, for a length-weighted mean year
    total = {"in_service_city_mi": 0.0, "all_mi": 0.0}
    for layer in ("sewer_gravity", "sewer_force"):
        for f in json.load(open(os.path.join(RAW, f"{layer}.geojson")))["features"]:
            if not f.get("geometry"):
                continue
            p = f["properties"]
            g = transform(TO_FT, shape(f["geometry"]))
            total["all_mi"] += g.length / 5280
            if p["lifecyclestatus"] not in IN_SERVICE or p["ownership"] not in CITY:
                continue
            total["in_service_city_mi"] += g.length / 5280
            yr = None
            if p["date_installed"] is not None:
                yr = (datetime.datetime(1970, 1, 1) + datetime.timedelta(milliseconds=p["date_installed"])).year
                yr = yr if 1850 <= yr <= 2026 else None
            for i in tree.query(g, predicate="intersects"):
                piece = g.intersection(geoms[i]).length
                n = names[i]
                ft[n] += piece
                value[n] += piece * cost_per_ft(p["diameter"])
                if p["material"] in ("VCP", "CT", "scTC", "CAS"):
                    old[n] += piece
                if yr:
                    dated[n] += piece
                    year_ft[n] += yr * piece

    L = pd.read_csv(os.path.join(OUT, "norfolk_leagues.csv"))
    L["era"] = L.median_sf_year_built.map(era)
    L["sewer_ft"] = L.league.map(ft).fillna(0).round()
    L["sewer_ft_per_home"] = (L.sewer_ft / L.housing_units_2020).where(L.housing_units_2020 > 0).round(1)
    L["street_ft"] = L.local_street_ft + L.arterial_collector_ft
    L["sewer_ft_per_street_ft"] = (L.sewer_ft / L.street_ft).where(L.street_ft > 0).round(2)
    L["clay_or_iron_share"] = (L.league.map(old).fillna(0) / L.sewer_ft).where(L.sewer_ft > 0).round(3)
    L["dated_share"] = (L.league.map(dated).fillna(0) / L.sewer_ft).where(L.sewer_ft > 0).round(3)
    L["mean_install_year"] = (L.league.map(year_ft) / L.league.map(dated)).round()
    L["sewer_value"] = L.league.map(value).fillna(0).round()
    L["sewer_value_per_home"] = (L.sewer_value / L.housing_units_2020).where(L.housing_units_2020 > 0).round()
    cols = ["league", "era", "housing_units_2020", "sewer_ft", "sewer_ft_per_home", "local_street_ft_per_unit",
            "all_street_ft_per_unit", "sewer_ft_per_street_ft", "clay_or_iron_share", "dated_share",
            "mean_install_year", "sewer_value_per_home", "taxable_value_per_unit"]
    L[cols].to_csv(os.path.join(OUT, "norfolk_pipes.csv"), index=False)

    ok = L[(L.housing_units_2020 >= 150) & (L.taxable_value > 0) & L.era.notna() & (L.league != "No Civic League")]
    eras = []
    for e in ERAS:
        x = ok[ok.era == e]
        hu = x.housing_units_2020.sum()
        dft = x.league.map(dated).fillna(0).sum()
        eras.append({
            "era": e, "homes": int(hu),
            "sewer_ft_per_home": float(x.sewer_ft.sum() / hu),
            "street_ft_per_home": float(x.street_ft.sum() / hu),
            "local_street_ft_per_home": float(x.local_street_ft.sum() / hu),
            "clay_or_iron_share": float(x.league.map(old).fillna(0).sum() / x.sewer_ft.sum()),
            "dated_share": float(dft / x.sewer_ft.sum()),
            "mean_install_year": float(x.league.map(year_ft).fillna(0).sum() / dft) if dft else None,
            "taxable_value_per_home": float(x.taxable_value.sum() / hu),
            "sewer_value_per_home": float(x.sewer_value.sum() / hu),
            # A year's share of each: sewer mains at the city's own pace (about 1% a year, a 100-year life, FY2026
            # CIP), two lanes of street resurfaced every 8 to 12 years.
            "sewer_per_year": float(x.sewer_value.sum() / hu / 100),
            "resurface_per_year": [float(x.street_ft.sum() / hu * 2 / 5280 * RESURFACE_PER_LANE_MILE / y)
                                   for y in RESURFACE_LIFE[::-1]],
            "tax_per_home": float(x.taxable_value.sum() / hu * 0.0123),
            # Marohn's ratio: private value per dollar of the public works in front of it (here only the sewer
            # mains and one resurfacing, so the true ratio is lower).
            "value_per_public_dollar": float(x.taxable_value.sum() / (x.sewer_value.sum() + x.street_ft.sum() * 2
                                                                       / 5280 * RESURFACE_PER_LANE_MILE)),
        })
    city = {k: round(v, 1) for k, v in total.items()}
    # The whole city's resurfacing: what the 8-12 year life asks against the FY2026 target of 50 lane-miles a year
    # and FY2024's 35 actual (Public Works, FY2026 adopted budget, p. 348).
    city["resurface_needed_per_year"] = [LANE_MILES / y * RESURFACE_PER_LANE_MILE for y in RESURFACE_LIFE[::-1]]
    city["resurface_target_per_year"] = 50 * RESURFACE_PER_LANE_MILE
    city["resurface_cycle_years_at_target"] = LANE_MILES / 50
    city["resurface_cycle_years_fy24"] = LANE_MILES / 35
    city["sewer_value_city"] = round(sum(value.values()))
    city["in_leagues_mi"] = round(sum(ft.values()) / 5280, 1)
    with open(os.path.join(OUT, "norfolk_pipes_eras.json"), "w") as f:
        json.dump({"city": city, "eras": eras}, f, indent=1, ensure_ascii=False)
    print(city)
    print(pd.DataFrame(eras).round(2).to_string(index=False))


if __name__ == "__main__":
    main()
