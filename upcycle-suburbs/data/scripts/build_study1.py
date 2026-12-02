"""Assets for Study 1 (what an acre gives, what it asks): the parcel map rasters and the league table the page
reads. Reads data/raw/ (fetch_norfolk.py, analyze_norfolk.py), writes study-1/.

    python3 data/scripts/build_study1.py
"""
import json
import os

import numpy as np
import pandas as pd
from PIL import Image, ImageDraw
from pyproj import Transformer
from shapely.geometry import shape, mapping
from shapely.ops import transform

HERE = os.path.dirname(__file__)
RAW = os.path.join(HERE, "../raw")
OUTD = os.path.join(HERE, "../output")
STUDY = os.path.join(HERE, "../../study-1")
TO_FT = Transformer.from_crs(4326, 2284, always_xy=True).transform
W = 1600                       # map width in px; height follows the city's shape
SS = 2                         # supersampling for smooth edges
TAX = 0.0123                   # FY2026 rate, $1.23 per $100 (Norfolk FY2026 budget ordinance)
UPKEEP = 16907                 # $ per lane-mile, collectors and local streets (CTB, proposed FY2027)

# Taxable value per parcel acre, in $M: bin edges and two ramps (light: pale -> deep; dark: deep -> pale).
EDGES = [0.5, 1.0, 1.5, 2.0, 3.0, 5.0]
LIGHT = ["#cce3fd", "#9dc8f7", "#6aabf1", "#338ced", "#2370cd", "#1757ac", "#0e3d7e"]
DARK = ["#0f2f5c", "#0f4a96", "#1b64be", "#257de0", "#519ced", "#84b9f3", "#cce3fd"]
EXEMPT = {"light": "#d9d9d6", "dark": "#33363b"}


def era(y):
    if pd.isna(y):
        return None
    return "pre-1930" if y < 1930 else "1930–45" if y < 1946 else "1946–70" if y < 1971 else "1971+"


def main():
    os.makedirs(STUDY, exist_ok=True)
    feats = json.load(open(os.path.join(RAW, "parcels.geojson")))["features"]
    acct = pd.read_csv(os.path.join(RAW, "norfolk_accounts.csv"), dtype={"gpin": str})
    tv = acct[acct.taxable].groupby("gpin").value.sum()
    anyacct = set(acct.gpin)

    geoms = []
    for f in feats:
        if f.get("geometry"):
            geoms.append((f["properties"]["GPIN"], transform(TO_FT, shape(f["geometry"]))))
    xs0, ys0, xs1, ys1 = zip(*(g.bounds for _, g in geoms))
    x0, y0, x1, y1 = min(xs0), min(ys0), max(xs1), max(ys1)
    pad = 0.01 * (x1 - x0)
    x0, y0, x1, y1 = x0 - pad, y0 - pad, x1 + pad, y1 + pad
    H = int(round(W * (y1 - y0) / (x1 - x0)))
    k = W / (x1 - x0)

    def px(x, y, s=1):
        return ((x - x0) * k * s, (y1 - y) * k * s)

    for mode, ramp in (("light", LIGHT), ("dark", DARK)):
        img = Image.new("RGBA", (W * SS, H * SS), (0, 0, 0, 0))
        dr = ImageDraw.Draw(img)
        for gp, g in geoms:
            area = g.area / 43560.0
            if gp in tv.index and tv[gp] > 0 and area > 0:
                v = tv[gp] / area / 1e6
                col = ramp[int(np.searchsorted(EDGES, v, side="right"))]
            elif gp in anyacct:
                col = EXEMPT[mode]
            else:
                continue
            for poly in getattr(g, "geoms", [g]):
                pts = [px(x, y, SS) for x, y in poly.exterior.coords]
                if len(pts) > 2:
                    dr.polygon(pts, fill=col)
        img = img.resize((W, H), Image.LANCZOS)
        img.quantize(colors=32, method=Image.FASTOCTREE).save(os.path.join(STUDY, f"map-{mode}.png"), optimize=True)

    # League outlines in the same pixel space, simplified to about half a pixel, with their numbers.
    L = pd.read_csv(os.path.join(OUTD, "norfolk_leagues.csv"))
    L["era"] = L.median_sf_year_built.map(era)
    rows = {r.league: r for r in L.itertuples()}
    out = []
    for f in json.load(open(os.path.join(RAW, "civic_leagues.geojson")))["features"]:
        n = f["properties"]["LEAGUE"].strip()
        g = transform(TO_FT, shape(f["geometry"])).buffer(0).simplify(0.6 / k)
        d = []
        for poly in getattr(g, "geoms", [g]):
            ring = [px(x, y) for x, y in poly.exterior.coords]
            d.append("M" + "L".join(f"{a:.1f},{b:.1f}" for a, b in ring) + "Z")
        r = rows.get(n)
        ok = (r is not None and r.housing_units_2020 >= 150 and r.taxable_value > 0
              and not pd.isna(r.median_sf_year_built) and n != "No Civic League")
        rec = {"n": n, "d": "".join(d), "ok": bool(ok)}
        if ok:
            ft = r.local_street_ft_per_unit
            vpu = r.taxable_value_per_unit
            rec.update({
                "era": r.era, "homes": int(r.housing_units_2020), "yr": int(r.median_sf_year_built),
                "vpa": int(r.taxable_value_per_parcel_acre), "vpu": int(vpu),
                "lot": float(r.median_sf_lot_acres), "ft": float(ft),
                "ints": float(r.intersections_per_sq_mi), "sw": float(r.sidewalk_ft_per_street_ft or 0),
                "upkeep": round(ft * 2 / 5280 * UPKEEP), "tax": round(vpu * TAX),
                "upa": float(r.units_per_land_acre),
            })
        out.append(rec)
    # Era summaries, pooled over leagues (sums, not averages of league ratios), with land vs buildings and
    # distance to downtown (straight line from the mean of Downtown Norfolk Civic League's parcel points).
    ok = L[(L.housing_units_2020 >= 150) & (L.taxable_value > 0) & L.median_sf_year_built.notna()
           & (L.league != "No Civic League")]
    pj = pd.read_csv(os.path.join(RAW, "norfolk_parcels_joined.csv"), dtype={"gpin": str})
    land = acct[acct.taxable].groupby("gpin").land_value.sum()
    pj["tland"] = pj.gpin.map(land).fillna(0)
    pj["tval"] = pj.gpin.map(tv).fillna(0)
    dt = pj[pj.league == "Downtown Norfolk Civic League"]
    cx, cy = dt.x.mean(), dt.y.mean()
    pj["mi"] = np.hypot(pj.x - cx, pj.y - cy) / 5280
    pj = pj.merge(ok[["league", "era"]], on="league")
    city_hu = int(pd.read_csv(os.path.join(RAW, "census_blocks_2020.csv")).HU100.sum())
    league_acres = float(L.parcel_acres.sum())
    eras = []
    for e in ["pre-1930", "1930–45", "1946–70", "1971+"]:
        x = ok[ok.era == e]
        p = pj[pj.era == e]
        hu = int(x.housing_units_2020.sum())
        ft = x.local_street_ft.sum() / hu
        vpu = x.taxable_value.sum() / hu
        eras.append({
            "era": e, "leagues": int(len(x)), "homes": hu, "home_share": hu / city_hu,
            "acres": float(x.parcel_acres.sum()), "acre_share": float(x.parcel_acres.sum()) / league_acres,
            "vpa": float(x.taxable_value.sum() / x.parcel_acres.sum()),
            "land_pa": float(p.tland.sum() / p.acres.sum()), "bldg_pa": float((p.tval.sum() - p.tland.sum())
                                                                              / p.acres.sum()),
            "ft": float(ft), "upkeep": ft * 2 / 5280 * UPKEEP, "tax": vpu * TAX,
            "mi": float(p.mi.median()),
        })
    bands = []
    for lo, hi in [(0, 2), (2, 3), (3, 4), (4, 5), (5, 6)]:
        b = pj[(pj.mi >= lo) & (pj.mi < hi)]
        row = {"band": f"{lo}–{hi} mi"}
        for e in ["pre-1930", "1946–70"]:
            q = b[b.era == e]
            row[e] = float(q.tval.sum() / q.acres.sum()) if q.acres.sum() > 50 else None
        bands.append(row)
    with open(os.path.join(STUDY, "leagues.json"), "w") as fh:
        json.dump({"w": W, "h": H, "edges": EDGES, "light": LIGHT, "dark": DARK, "eras": eras, "bands": bands,
                   "city_hu": city_hu, "leagues": out}, fh, separators=(",", ":"))
    print(json.dumps(eras, indent=1, ensure_ascii=False))
    print(bands)
    print(W, H, sum(1 for o in out if o["ok"]), "leagues with numbers")


if __name__ == "__main__":
    main()
