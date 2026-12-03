"""Assets for the walk-to-shops map and the mixture figures: home parcels colored by the walk to the nearest shop
cluster, in the same pixel space as the value map (so the league outlines in leagues.json fit both), and
mixture.json with the era, ring and per-league numbers and the tax-bill split. Reads data/raw/ and data/output/
(analyze_mixture.py, tax_bill.py), writes study-1/.

    python3 data/scripts/build_walk.py
"""
import json
import os
import warnings

import numpy as np
import pandas as pd
from PIL import Image, ImageDraw
from pyproj import Transformer
from shapely.geometry import shape
from shapely.ops import transform

warnings.filterwarnings("ignore", category=DeprecationWarning)
HERE = os.path.dirname(__file__)
RAW = os.path.join(HERE, "../raw")
OUTD = os.path.join(HERE, "../output")
STUDY = os.path.join(HERE, "../../study-1")
TO_FT = Transformer.from_crs(4326, 2284, always_xy=True).transform
W, SS = 1600, 2                # must match build_study1.py

HOMES = {"Single Family - Detached", "Single Family - Attached", "Duplex", "Triplex", "Fourplex", "Apartment",
         "Condominium", "Co-op", "Residential"}
# Walk to the nearest shop cluster, in feet: a quarter mile, a half, three quarters, a mile. Near is deep, far pale.
WALK_EDGES = [1320, 2640, 3960, 5280]
LIGHT = ["#0b4f4a", "#1c7a70", "#46a596", "#93cfc2", "#d9efe9"]   # teal, so the orange postwar outlines stay legible
DARK = ["#d9efe9", "#93cfc2", "#46a596", "#1c7a70", "#0d3d39"]
OTHER = {"light": "#e4e4e0", "dark": "#2b2e33"}
DOT = {"light": ("#1d1f24", "#ffffff"), "dark": ("#f4f4f2", "#16181c")}   # shop clusters: fill, ring


def main():
    feats = json.load(open(os.path.join(RAW, "parcels.geojson")))["features"]
    walk = pd.read_csv(os.path.join(RAW, "norfolk_parcel_walk.csv"), dtype={"gpin": str}).set_index("gpin")
    shops = pd.read_csv(os.path.join(RAW, "norfolk_shop_blocks.csv"))
    geoms = [(f["properties"]["GPIN"], transform(TO_FT, shape(f["geometry"]))) for f in feats if f.get("geometry")]
    xs0, ys0, xs1, ys1 = zip(*(g.bounds for _, g in geoms))
    x0, y0, x1, y1 = min(xs0), min(ys0), max(xs1), max(ys1)
    pad = 0.01 * (x1 - x0)
    x0, y0, x1, y1 = x0 - pad, y0 - pad, x1 + pad, y1 + pad
    H = int(round(W * (y1 - y0) / (x1 - x0)))
    k = W / (x1 - x0)

    for mode, ramp in (("light", LIGHT), ("dark", DARK)):
        img = Image.new("RGBA", (W * SS, H * SS), (0, 0, 0, 0))
        dr = ImageDraw.Draw(img)
        for gp, g in geoms:
            if gp not in walk.index:
                continue
            r = walk.loc[gp]
            if isinstance(r, pd.DataFrame):
                r = r.iloc[0]
            if r.use in HOMES:
                col = ramp[int(np.searchsorted(WALK_EDGES, r.walk_shop_ft, side="left"))]
            else:
                col = OTHER[mode]
            for poly in getattr(g, "geoms", [g]):
                pts = [((x - x0) * k * SS, (y1 - y) * k * SS) for x, y in poly.exterior.coords]
                if len(pts) > 2:
                    dr.polygon(pts, fill=col)
        # Shop clusters (the blocks the walk is measured to), area proportional to their shop jobs.
        fill, ring = DOT[mode]
        for r in shops.itertuples():
            cx, cy = (r.x - x0) * k * SS, (y1 - r.y) * k * SS
            rad = SS * (1.6 + 0.32 * np.sqrt(r.shop))
            dr.ellipse([cx - rad - SS, cy - rad - SS, cx + rad + SS, cy + rad + SS], fill=ring)
            dr.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=fill)
        img = img.resize((W, H), Image.LANCZOS)
        img.quantize(colors=32, method=Image.FASTOCTREE).save(os.path.join(STUDY, f"walk-{mode}.png"), optimize=True)

    mix = json.load(open(os.path.join(OUTD, "norfolk_mixture_eras.json")))
    M = pd.read_csv(os.path.join(OUTD, "norfolk_mixture.csv"))
    leagues = {}
    for r in M.itertuples():
        if r.homes and r.homes >= 150:
            leagues[r.league] = {
                "walk": int(r.median_walk_to_shops_ft), "q": round(r.homes_within_quarter_mile_walk_of_shops, 3),
                "jobs": int(r.median_jobs_within_half_mile_walk), "shopjobs": int(r.median_shop_jobs_within_half_mile_walk),
                "jpr": None if pd.isna(r.jobs_per_100_residents) else float(r.jobs_per_100_residents),
                "ages": None if pd.isna(r.age_iqr) else int(r.age_iqr),
            }
    bill = json.load(open(os.path.join(OUTD, "norfolk_tax_bill.json")))
    pipes = json.load(open(os.path.join(OUTD, "norfolk_pipes_eras.json")))
    P = pd.read_csv(os.path.join(OUTD, "norfolk_pipes.csv")).set_index("league")
    for n, rec in leagues.items():
        if n in P.index and not pd.isna(P.loc[n, "sewer_ft_per_home"]):
            rec["sewer"] = float(P.loc[n, "sewer_ft_per_home"])

    # Jacobs's four conditions by era, over the same leagues as everything else: jobs per 100 residents (mixed
    # primary uses), intersections per square mile (short blocks), the middle half of building years (aged
    # buildings), residents and jobs per land acre (concentration); plus the share of parcel land zoned single-family.
    L = pd.read_csv(os.path.join(OUTD, "norfolk_leagues.csv"))
    X = M.merge(L[["league", "land_acres_census", "sf_zoned_share_of_parcel_acres", "parcel_acres"]], on="league")
    ok = X[(X.housing_units_2020 >= 150) & (X.taxable_value > 0) & X.era.notna() & (X.league != "No Civic League")]
    four = []
    for e in ["pre-1930", "1930–45", "1946–70", "1971+"]:
        x = ok[ok.era == e]
        four.append({
            "era": e,
            "jobs_per_100": float(100 * x.jobs.sum() / x.residents.sum()),
            "ints": float(x.intersections_per_sq_mi.median()),
            "dead": float(x.dead_end_share.median()),
            "age_iqr": float(x.age_iqr.median()),
            "conc": float((x.residents.sum() + x.jobs.sum()) / x.land_acres_census.sum()),
            "sf_zoned": float((x.sf_zoned_share_of_parcel_acres * x.parcel_acres).sum() / x.parcel_acres.sum()),
        })
    with open(os.path.join(STUDY, "mixture.json"), "w") as fh:
        json.dump({"walk_edges": WALK_EDGES, "light": LIGHT, "dark": DARK, "eras": mix["eras"],
                   "bands": mix["bands"], "city": mix["city"], "leagues": leagues, "bill": bill,
                   "pipes": pipes, "four": four}, fh, separators=(",", ":"), ensure_ascii=False)
    print(json.dumps(four, indent=1, ensure_ascii=False))
    print(W, H, len(leagues), "leagues")


if __name__ == "__main__":
    main()
