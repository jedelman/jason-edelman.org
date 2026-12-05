"""Per civic league in Norfolk: what each acre yields (assessed value) and what it asks of the city (streets and
sidewalks per home), plus street connectivity. Reads data/raw/ (fetch_norfolk.py), writes data/output/.

Every parcel, block and street segment in the city is counted once, so the walkable and suburban
neighborhoods come out of one table rather than hand-picked examples.

    python3 data/scripts/analyze_norfolk.py
"""
import collections
import json
import os

import numpy as np
import pandas as pd
from pyproj import Transformer
from shapely import STRtree
from shapely.geometry import Point, shape
from shapely.ops import transform  # noqa: E402

HERE = os.path.dirname(__file__)
RAW = os.path.join(HERE, "../raw")
OUT = os.path.join(HERE, "../output")
FT2_PER_ACRE = 43560.0
FT_PER_MILE = 5280.0
# Virginia State Plane South, US survey feet: lengths and areas in feet.
TO_FT = Transformer.from_crs(4326, 2284, always_xy=True).transform


def load(name):
    with open(os.path.join(RAW, f"{name}.geojson")) as f:
        return json.load(f)["features"]


def proj(geom):
    return transform(TO_FT, geom)


def main():
    os.makedirs(OUT, exist_ok=True)

    # Neighborhoods: civic league areas. "No Civic League" pieces are kept as one leftover group.
    leagues = []
    for f in load("civic_leagues"):
        g = proj(shape(f["geometry"])).buffer(0)
        leagues.append((f["properties"]["LEAGUE"].strip(), g))
    names = [n for n, _ in leagues]
    geoms = [g for _, g in leagues]
    tree = STRtree(geoms)

    def league_of(pt):
        for i in tree.query(pt, predicate="intersects"):
            return names[i]
        return None

    # Parcels: area from geometry, joined to assessments by GPIN.
    a = pd.read_csv(os.path.join(RAW, "assessments.csv"), dtype=str)
    for c in ["current_total_value", "current_land_value", "current_improvement_value", "acreage",
              "residential_finished_living", "commercial_building_area", "improvement_year_built", "consideration"]:
        a[c] = pd.to_numeric(a[c], errors="coerce")
    a["code"] = a.property_class_description.str[:3]
    # One account (lrsn) can have several building cards (extension C01, C02, ... / R01, R02, ...). Each card
    # repeats the account's land, improvement and total values (checked: all 1,036 multi-card accounts carry
    # identical totals on every card), so values are taken once per account and building areas are summed.
    acct = a.groupby("lrsn").agg(
        gpin=("gpin", "first"),
        value=("current_total_value", "first"),
        land_value=("current_land_value", "first"),
        use=("property_use", "first"),
        code=("code", "first"),
        year_built=("improvement_year_built", "min"),
        living_sf=("residential_finished_living", "sum"),
        commercial_sf=("commercial_building_area", "sum"),
        legal=("legal_description", "first"),
        transfer_date=("transfer_date", "first"),
        consideration=("consideration", "first"),
    )
    # Taxable: everything except the 6xx public/exempt classes and the assessor's Non-Taxable use.
    acct["taxable"] = ~(acct.code.fillna("").str.startswith("6") | (acct.use == "Non-Taxable"))
    acct["taxable_value"] = acct.value.where(acct.taxable, 0)
    acct.to_csv(os.path.join(RAW, "norfolk_accounts.csv"))
    per_gpin = acct.groupby("gpin").agg(
        value=("value", "sum"),
        land_value=("land_value", "sum"),
        taxable_value=("taxable_value", "sum"),
        accounts=("value", "size"),
        use=("use", "first"),
        code=("code", "first"),
        year_built=("year_built", "min"),
        living_sf=("living_sf", "sum"),
        commercial_sf=("commercial_sf", "sum"),
        legal=("legal", "first"),
    )

    parcels = []
    for f in load("parcels"):
        if not f.get("geometry"):
            continue
        g = proj(shape(f["geometry"]))
        gp = f["properties"]["GPIN"]
        parcels.append((gp, g.area / FT2_PER_ACRE, g.representative_point()))
    pdf = pd.DataFrame(parcels, columns=["gpin", "acres", "pt"]).drop_duplicates("gpin")
    pdf["league"] = [league_of(p) for p in pdf.pt]
    pdf = pdf.merge(per_gpin, left_on="gpin", right_index=True, how="left")

    # Zoning of each parcel (the district under its representative point).
    zones = [(f["properties"]["ZONE"], proj(shape(f["geometry"])).buffer(0)) for f in load("zoning")
             if f.get("geometry")]
    ztree = STRtree([g for _, g in zones])
    pdf["zone"] = [next((zones[i][0] for i in ztree.query(p, predicate="intersects")), None) for p in pdf.pt]

    # Housing units and people: 2020 Census blocks, by internal point.
    b = pd.read_csv(os.path.join(RAW, "census_blocks_2020.csv"), dtype={"GEOID": str})
    b["pt"] = [Point(*TO_FT(float(x), float(y))) for x, y in zip(b.INTPTLON, b.INTPTLAT)]
    b["league"] = [league_of(p) for p in b.pt]

    # Streets: length inside each league, split by the city's right-of-way class.
    streets = [(f["properties"], proj(shape(f["geometry"]))) for f in load("streets") if f.get("geometry")]
    st_len = collections.defaultdict(float)          # (league, row class) -> feet
    for props, g in streets:
        for i in tree.query(g, predicate="intersects"):
            st_len[(names[i], props.get("ROW") or "?")] += g.intersection(geoms[i]).length

    # Connectivity: street-graph nodes from segment endpoints (rounded to 1 ft). Degree 1 = dead end
    # (cul-de-sac or stub); degree >= 3 = intersection. Limited-access highways (CLASS 1) are left out.
    deg = collections.Counter()
    for props, g in streets:
        if props.get("CLASS") == "1":
            continue
        for line in getattr(g, "geoms", [g]):
            cs = list(line.coords)
            for x, y in (cs[0][:2], cs[-1][:2]):
                deg[(round(x), round(y))] += 1
    nodes = collections.defaultdict(lambda: [0, 0])  # league -> [intersections, dead ends]
    for (x, y), d in deg.items():
        lg = league_of(Point(x, y))
        if lg is None:
            continue
        if d >= 3:
            nodes[lg][0] += 1
        elif d == 1:
            nodes[lg][1] += 1

    sw_len = collections.defaultdict(float)
    for f in load("sidewalks"):
        if not f.get("geometry"):
            continue
        g = proj(shape(f["geometry"]))
        for i in tree.query(g, predicate="intersects"):
            sw_len[names[i]] += g.intersection(geoms[i]).length

    # Aggregate. Several "No Civic League" polygons share a name; their sums add.
    area = collections.defaultdict(float)
    for n, g in leagues:
        area[n] += g.area / FT2_PER_ACRE
    rows = []
    for n in sorted(set(names)):
        p = pdf[pdf.league == n]
        bl = b[b.league == n]
        hu = int(bl.HU100.sum())
        land_acres = bl.AREALAND.sum() / 4046.8564224  # census blocks' land area, m² -> acres (no water)
        pop = int(bl.POP100.sum())
        sf = p[p.use == "Single Family - Detached"]
        local_ft = st_len.get((n, "residential"), 0.0)
        art_ft = st_len.get((n, "arterial/collector"), 0.0)
        sq_mi = area[n] / 640.0
        ints, dead = nodes.get(n, [0, 0])
        rows.append({
            "league": n,
            "gross_acres": round(area[n], 1),
            "parcel_acres": round(p.acres.sum(), 1),
            "parcels": len(p),
            "housing_units_2020": hu,
            "population_2020": pop,
            "land_acres_census": round(land_acres, 1),
            "units_per_gross_acre": round(hu / area[n], 2) if area[n] else None,
            "units_per_land_acre": round(hu / land_acres, 2) if land_acres else None,
            "taxable_value": int(p.taxable_value.sum()),
            "taxable_value_per_parcel_acre": int(p.taxable_value.sum() / p.acres.sum()) if p.acres.sum() else None,
            "taxable_value_per_gross_acre": int(p.taxable_value.sum() / area[n]) if area[n] else None,
            "taxable_value_per_land_acre": int(p.taxable_value.sum() / land_acres) if land_acres else None,
            "taxable_value_per_unit": int(p.taxable_value.sum() / hu) if hu else None,
            "local_street_ft": round(local_ft),
            "arterial_collector_ft": round(art_ft),
            "local_street_ft_per_unit": round(local_ft / hu, 1) if hu else None,
            "all_street_ft_per_unit": round((local_ft + art_ft) / hu, 1) if hu else None,
            "sidewalk_ft_per_unit": round(sw_len.get(n, 0.0) / hu, 1) if hu else None,
            "sidewalk_ft_per_street_ft": round(sw_len.get(n, 0.0) / (local_ft + art_ft), 2)
            if local_ft + art_ft else None,
            "intersections_per_sq_mi": round(ints / sq_mi, 1) if sq_mi else None,
            "dead_end_share": round(dead / (ints + dead), 3) if ints + dead else None,
            "sf_detached_share_of_parcels": round(len(sf) / len(p), 3) if len(p) else None,
            "median_sf_year_built": int(sf.year_built.median()) if sf.year_built.notna().any() else None,
            "median_sf_lot_acres": round(sf.acres.median(), 3) if len(sf) else None,
            "sf_zoned_share_of_parcel_acres": round(p[p.zone.fillna("").str.startswith("SF")].acres.sum()
                                                   / p.acres.sum(), 3) if p.acres.sum() else None,
            "top_zone": p.zone.value_counts().index[0] if p.zone.notna().any() else None,
        })
    df = pd.DataFrame(rows)
    df.to_csv(os.path.join(OUT, "norfolk_leagues.csv"), index=False)

    # Parcel-level table for maps and later models (no owner fields exist in raw).
    pdf["x"] = [p.x for p in pdf.pt]
    pdf["y"] = [p.y for p in pdf.pt]
    pdf["taxable_value_per_acre"] = np.where(pdf.acres > 0, pdf.taxable_value / pdf.acres, np.nan)
    pdf.drop(columns=["pt"]).to_csv(os.path.join(RAW, "norfolk_parcels_joined.csv"), index=False)

    city = {
        "parcels": int(len(pdf)),
        "parcels_unmatched_to_assessment": int(pdf.value.isna().sum()),
        "parcels_outside_any_league": int(pdf.league.isna().sum()),
        "housing_units_2020": int(b.HU100.sum()),
        "housing_units_outside_any_league": int(b[b.league.isna()].HU100.sum()),
        "taxable_value": int(pdf.taxable_value.sum()),
        "local_street_ft": round(sum(v for (n, r), v in st_len.items() if r == "residential")),
    }
    with open(os.path.join(OUT, "norfolk_city_checks.json"), "w") as f:
        json.dump(city, f, indent=2)
    print(json.dumps(city, indent=2))


if __name__ == "__main__":
    main()
