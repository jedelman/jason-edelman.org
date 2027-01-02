"""Redlining: the 1940 HOLC map of the Norfolk harbor against the same ground today.

Jason (12-07): "There's definitely a HOLC map for Norfolk, I've seen it - find it. I think it'll be illuminating."

  1. The map: Mapping Inequality (University of Richmond Digital Scholarship Lab), the Home Owners' Loan Corporation's
     "Norfolk" survey, 100 areas graded A (best) to D (hazardous), with the field reports (area descriptions) from
     americanpanorama/HOLC_Area_Description_Data, joined on area_id. The survey is dated October 1939 to January 1940
     (the codebook gives 1940) and covers the whole harbor: Norfolk, Portsmouth, South Norfolk, Norfolk County, Newport
     News, Warwick and Elizabeth City counties, Hampton and Phoebus.
  2. 1940, from the reports: the share of each grade's areas recorded as Black ("Negro" in the form), and whose
     occupations name the Navy, the Navy Yard, shipyards or government work.
  3. Today: every 2023 block group in the cities the map reaches, with the share of its land inside each grade.
     A block group belongs to a grade if half or more of its land lies in areas of that grade. Its 2019-2023 ACS
     households, vehicles (B25044), median income (B19013), Black share (B03002), homes per acre (B25001 over TIGER
     land), and jobs within 45 minutes by bus (the router's matrix, data/raw/transit_run/). Compared with the block
     groups outside the 1940 map in the same six cities, which are mostly built after it.
  4. The white D areas: six areas graded D in 1940 with few or no Black residents recorded. Today's outcomes for
     block groups in Black D areas, white D areas, and C areas side by side.

Limits: the grades recorded who already lived where, so a grade is not an experiment; a block group is coarser than
the 1940 areas, and many 1940 neighborhoods were cleared since (urban renewal, highways, the Navy's own expansion);
one record (A3) is a copy of A2's in the source data.

Reads data/raw/holc/mappinginequality.json, the area descriptions (HOLC_AD, default
/home/user/americanpanorama/holc_area_description_data/ad_data.json, fetched by fetch_public_work.py into
data/raw/holc/), data/raw/tiger/, data/raw/acs/ and the router matrix; writes data/output/redlining.json.

    python3 data/scripts/analyze_redlining.py
"""
import json
import os
import re

import numpy as np
import pandas as pd
import shapefile
from shapely.geometry import shape
from shapely.strtree import STRtree

HERE = os.path.dirname(__file__)
RAW = os.path.join(HERE, "../raw")
OUT = os.path.join(HERE, "../output")
SIX = {"51550": "Chesapeake", "51650": "Hampton", "51700": "Newport News", "51710": "Norfolk", "51740": "Portsmouth",
       "51810": "Virginia Beach"}
if os.environ.get("GROUND") == "whole":                              # the bus map's ground (twin.py)
    SIX.update({"51800": "Suffolk", "51735": "Poquoson", "51199": "York County", "51095": "James City County", "51830": "Williamsburg"})
AD = os.environ.get("HOLC_AD", os.path.join(RAW, "holc", "ad_data.json"))
PUBLIC_WORK = r"\bnav(y|al)\b|navy yard|shipyard|ship ?yard|government|municipal|langley"
GRADES = ["A", "B", "C", "D"]
KEEP = ["city", "grade", "d_kind", "mapped", "score", "share_D", "households", "cars_per_hh", "carless", "income",
        "black", "j45", "homes_acre"]


def holc():
    J = json.load(open(os.path.join(RAW, "holc", "mappinginequality.json")))
    F = [f for f in J["features"] if f["properties"].get("state") == "VA" and f["properties"].get("city") == "Norfolk"
         and f["geometry"]]
    ad = {x["area_id"]: x for x in json.load(open(AD)) if x.get("state") == "VA" and x.get("city") == "Norfolk"}
    rows = []
    for f in F:
        p = f["properties"]
        a = ad.get(p["area_id"], {})
        pct = re.search(r"(\d+)", a.get("negro_percent") or "")
        occ = a.get("occupation_or_type") or ""
        rows.append(dict(area_id=p["area_id"], label=p["label"], grade=p["grade"] or None, geom=shape(f["geometry"]),
                         location=a.get("location"), date=a.get("date"), black_pct=int(pct.group(1)) if pct else None,
                         occupation=occ, public_work=bool(re.search(PUBLIC_WORK, occ, re.I)),
                         infiltration=a.get("infiltration_of"), remarks=a.get("clarifying_remarks")))
    return rows


def block_groups():
    r = shapefile.Reader(os.path.join(RAW, "tiger", "cb_2023_51_bg_500k.shp"))
    out = {}
    for sr in r.iterShapeRecords():
        d = sr.record.as_dict()
        if d["STATEFP"] + d["COUNTYFP"] in SIX:
            out[d["GEOID"]] = dict(geom=shape(sr.shape.__geo_interface__), aland=d["ALAND"])
    return out


def acs_bg():
    cols = {"b25044": [f"B25044_E{i:03d}" for i in range(1, 16)], "b19013": ["B19013_E001"],
            "b03002": ["B03002_E001", "B03002_E003", "B03002_E004"], "b25001": ["B25001_E001"]}
    out = None
    for t, c in cols.items():
        d = pd.read_csv(os.path.join(RAW, "acs", f"acsdt5y2023-{t}.dat"), sep="|", dtype=str, usecols=["GEO_ID"] + c)
        d = d[d.GEO_ID.str.startswith("1500000US51")]
        d = d.set_index(d.GEO_ID.str[-12:]).drop(columns="GEO_ID").apply(pd.to_numeric, errors="coerce")
        out = d if out is None else out.join(d)
    hh = out.B25044_E001
    veh = sum(k * (out[f"B25044_E{3 + k:03d}"] + out[f"B25044_E{10 + k:03d}"]) for k in range(6))
    return pd.DataFrame({"households": hh, "cars_per_hh": veh / hh,
                         "carless": (out.B25044_E003 + out.B25044_E010) / hh,
                         "renters": out.B25044_E009 / hh, "income": out.B19013_E001.where(out.B19013_E001 > 0),
                         "black": out.B03002_E004 / out.B03002_E001, "white": out.B03002_E003 / out.B03002_E001,
                         "people": out.B03002_E001, "homes": out.B25001_E001})


def overlay(H, G):
    tree = STRtree([h["geom"] for h in H])
    rows = {}
    for gid, g in G.items():
        area = g["geom"].area
        sh = dict.fromkeys(GRADES, 0.0)
        black_d = white_d = pw = 0.0
        for i in tree.query(g["geom"]):
            h = H[i]
            if h["grade"] not in GRADES:
                continue
            a = g["geom"].intersection(h["geom"]).area / area
            sh[h["grade"]] += a
            if h["grade"] == "D" and h["black_pct"] is not None:
                if h["black_pct"] >= 50:
                    black_d += a
                elif h["black_pct"] <= 10:
                    white_d += a
            if h["public_work"]:
                pw += a
        mapped = sum(sh.values())
        dom = max(GRADES, key=lambda k: sh[k])
        rows[gid] = dict(**{f"share_{k}": round(v, 3) for k, v in sh.items()}, mapped=round(mapped, 3),
                         grade=dom if sh[dom] >= 0.5 else ("mixed" if mapped >= 0.5 else "after 1940"),
                         black_d=round(black_d, 3), white_d=round(white_d, 3), public_work_1940=round(pw, 3),
                         score=round(sum((i + 1) * sh[k] for i, k in enumerate(GRADES)) / mapped, 3) if mapped > 0.05
                         else None)
    return pd.DataFrame(rows).T


def reach45():
    m = json.load(open(os.path.join(RAW, "transit_run", "tt_matrix.json")))
    a = {x["id"]: x["jobs"] for x in json.load(open(os.path.join(RAW, "transit_run", "access_bg_rerun.json")))["bg"]}
    ids = m["ids"]
    jobs = np.array([a[i] for i in ids])
    return pd.Series({o: float(jobs[np.array(tt) <= 45].sum()) for o, tt in m["tt"].items()}, name="j45")


def wmean(d, col, w="households"):
    z = d[[col, w]].dropna()
    return round(float((z[col] * z[w]).sum() / z[w].sum()), 4) if len(z) else None


def summarise(D, by):
    out = {}
    for k, d in D.groupby(by):
        out[k] = dict(block_groups=int(len(d)), households=int(d.households.sum()),
                      **{c: wmean(d, c) for c in ("cars_per_hh", "carless", "income", "black", "renters", "j45",
                                                  "homes_acre")})
    return out


def main():
    H = holc()
    G = block_groups()
    D = overlay(H, G).join(acs_bg(), how="left").join(reach45(), how="left")
    D["homes_acre"] = D.homes / (pd.Series({k: v["aland"] for k, v in G.items()}) / 4046.86)
    D["city"] = D.index.str[:5].map(SIX)
    D = D[D.households >= 50].copy()
    for c in D.columns:
        if c not in ("grade", "city"):
            D[c] = pd.to_numeric(D[c], errors="coerce")
    D["d_kind"] = np.where(D.black_d >= 0.5, "Black D (50%+ Black in 1940)",
                           np.where(D.white_d >= 0.5, "white D (10% or less Black in 1940)", None))
    graded = [h for h in H if h["grade"] in GRADES]
    y1940 = {g: dict(areas=sum(1 for h in graded if h["grade"] == g),
                     recorded_black=sum(1 for h in graded if h["grade"] == g and (h["black_pct"] or 0) >= 50),
                     any_black=sum(1 for h in graded if h["grade"] == g and (h["black_pct"] or 0) > 0),
                     public_work=sum(1 for h in graded if h["grade"] == g and h["public_work"])) for g in GRADES}
    pw_by_race = {k: dict(areas=len(v), public_work=sum(h["public_work"] for h in v)) for k, v in
                  (("Black areas (50%+)", [h for h in graded if (h["black_pct"] or 0) >= 50]),
                   ("white areas (10% or less)", [h for h in graded if (h["black_pct"] or 0) <= 10]))}
    out = dict(
        y1940=y1940, public_work_by_race_1940=pw_by_race,
        areas=[{k: v for k, v in h.items() if k != "geom"} for h in sorted(graded, key=lambda h: (
            h["grade"], int(re.sub(r"\D", "", h["label"]) or 0)))],
        today_by_grade=summarise(D, "grade"),
        today_by_grade_city=summarise(D[D.grade.isin(GRADES + ["after 1940"])], ["city", "grade"]),
        today_d_kind=summarise(D[D.d_kind.notna()], "d_kind"),
        block_groups={k: {c: (None if pd.isna(r[c]) else (round(float(r[c]), 3) if c not in ("grade", "city", "d_kind")
                                                            else r[c])) for c in KEEP} for k, r in D.iterrows()},
    )
    out["today_by_grade_city"] = {f"{k[0]}|{k[1]}": v for k, v in out["today_by_grade_city"].items()}
    with open(os.path.join(OUT, "redlining.json"), "w") as f:
        json.dump(out, f, indent=1)
    print(json.dumps(y1940), json.dumps(pw_by_race))
    print(pd.DataFrame(out["today_by_grade"]).T.to_string())
    print(pd.DataFrame(out["today_d_kind"]).T.to_string())
    print(pd.DataFrame(out["today_by_grade_city"]).T.to_string())


if __name__ == "__main__":
    main()
