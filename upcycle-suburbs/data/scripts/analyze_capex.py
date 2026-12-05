"""Where Norfolk's street capital has gone, FY2010 to FY2027: the adopted Capital Improvement Plans' street, bridge,
signal, sidewalk and trail projects, sorted by kind and placed in a civic league where the plan says where.

The plans tag few projects by neighborhood. Each row's location is the "Property Address" or "Location" on its
description page; this places it from that text: an address (matched to the assessor's parcels), an intersection of
two named streets, a named street (the league holding most of its length within the city), or a league's name. What
can't be placed ("Citywide", "Various", blank) is counted as citywide.

Reads data/capex/norfolk_cip_projects_by_year.csv (see data/capex/README.md) and data/raw/, writes
data/output/norfolk_capex.csv (one row per project-year, with kind and place) and data/output/norfolk_capex.json.

    python3 data/scripts/analyze_capex.py

Limits. These are adopted appropriations, not spending: a project can be funded across several years, delayed or
cut. Projects the Commonwealth builds on Norfolk's arterials appear here only where the city puts in money (a match,
a share), so state-built road work is undercounted. And the arterials themselves were built before FY2010.
"""
import collections
import json
import os
import re

import pandas as pd
from shapely import STRtree
from shapely.geometry import Point, shape
from shapely.ops import transform

from walkgraph import RAW, TO_FT

HERE = os.path.dirname(__file__)
CAPEX = os.path.join(HERE, "../capex/norfolk_cip_projects_by_year.csv")
OUT = os.path.join(HERE, "../output")

# Kinds, tested in this order against the project name. Flooding and drainage projects are left out even when they
# name a street: they are storm water, not the street.
KINDS = [
    ("not streets", r"flood|drainage|outfall|pump station|bulkhead|seawall|shoreline|water|sewer|plant|garage|"
                    r"parking lot|school|library|park\b|recreation|center\b|cemeter|zoo|museum|arena|stadium|"
                    r"facilit|elevator|courthouse|jail|fire station|police|fleet|ADA Master Plan|broadband|"
                    r"dredging|cruise terminal|fishing pier|multi-purpose space|acquire property|channel"),
    ("transit", r"light rail|transit"),
    # Streets and utilities for a redevelopment site or a neighborhood plan, not separable from what else they buy.
    ("redevelopment sites", r"neigh\.? plan|neighborhood plan|emerging districts:(?! arts)|"
                            r"office tower|moton circle|j\.t\. west|atlantic city|infrastructure improvements in"),
    ("walking and biking", r"sidewalk|walkway|pedestrian|bicycl|bike|greenway|sharrow|trail|ADA ramp|"
                           r"complete street|for pedestrians"),
    ("streetscape", r"streetscap|corridor|gateway|beautif"),
    ("signals and lights", r"signal|street light|LED|intersection"),
    ("bridges", r"bridge"),
    ("roads", r"street|road|avenue|\bave\b|boulevard|blvd|drive|highway|lane|connector|two-way|traffic|"
              r"transportation|resurfac|paving|pavement|culvert|underpass|infrastructure"),
]
# Projects whose description pages split them across kinds (read 2026-12-03): the FY2017 "Ensure Citywide
# Infrastructure Improvements" is $11.6 million of state urban allocation funds, "$3.5 million for Granby Street
# bridge infrastructure improvements and $8.1 million for citywide neighborhood pedestrian improvements".
SPLITS = {("Ensure Citywide Infrastructure Improvements", 2017): [("bridges", 3_500_000, "Granby Street"),
                                                                ("walking and biking", 8_100_000, None)]}
NOT_PLACED = re.compile(r"^\s*$|citywide|city-wide|various|multiple|throughout|n/a|tbd|city of norfolk", re.I)
SUFFIX = {"street": "STREET", "st": "STREET", "avenue": "AVENUE", "ave": "AVENUE", "av": "AVENUE",
          "road": "ROAD", "rd": "ROAD", "boulevard": "BOULEVARD", "blvd": "BOULEVARD", "drive": "DRIVE",
          "dr": "DRIVE", "highway": "HIGHWAY", "hwy": "HIGHWAY", "lane": "LANE", "ln": "LANE", "way": "WAY",
          "parkway": "PARKWAY", "pkwy": "PARKWAY", "place": "PLACE", "circle": "CIRCLE"}
CORRIDORS = {  # the transects' streets, and the strip roads Study 2 walks, as they appear in project names
    "Military Highway": r"military h", "Virginia Beach Boulevard": r"virginia beach b|vb blvd",
    "Chesapeake Boulevard": r"chesapeake b", "Brambleton Avenue": r"brambleton", "Granby Street": r"granby",
    "Colley Avenue": r"colley", "21st Street": r"\b21st st", "Tidewater Drive": r"tidewater d",
    "Little Creek Road": r"little creek", "Hampton Boulevard": r"hampton b", "Military Circle": r"military circle",
}


def kind_of(name):
    for k, pat in KINDS:
        if re.search(pat, name, re.I):
            return k
    return "not streets"


def norm_street(text):
    """'Colonial Ave.' -> 'COLONIAL AVENUE'; directional prefixes dropped (the city file has E/W/N/S variants)."""
    t = re.sub(r"[.,']", "", text).strip().split()
    t = [w for w in t if w.upper() not in {"N", "S", "E", "W", "NORTH", "SOUTH", "EAST", "WEST"} or len(t) <= 2]
    if not t:
        return ""
    last = SUFFIX.get(t[-1].lower())
    return " ".join([w.upper() for w in t[:-1]] + [last or t[-1].upper()])


def main():
    leagues = [(f["properties"]["LEAGUE"].strip(), transform(TO_FT, shape(f["geometry"])).buffer(0))
               for f in json.load(open(os.path.join(RAW, "civic_leagues.geojson")))["features"]]
    names = [n for n, _ in leagues]
    ltree = STRtree([g for _, g in leagues])

    def league_at(pt):
        for i in ltree.query(pt, predicate="intersects"):
            return names[i]
        return None

    # Streets by name (without direction), with the league holding the most of each.
    seg_by = collections.defaultdict(list)
    for f in json.load(open(os.path.join(RAW, "streets.geojson")))["features"]:
        p = f["properties"]
        if f.get("geometry") and p.get("FULLNAME"):
            seg_by[norm_street(p["FULLNAME"])].append(transform(TO_FT, shape(f["geometry"])))
    street_league = {}
    for s, gs in seg_by.items():
        acc = collections.Counter()
        for g in gs:
            for i in ltree.query(g, predicate="intersects"):
                acc[names[i]] += g.intersection(leagues[i][1]).length
        if acc:
            street_league[s] = acc.most_common(1)[0][0]
    ends = collections.defaultdict(set)   # rounded node -> street names meeting there
    for s, gs in seg_by.items():
        for g in gs:
            for c in (g.coords[0], g.coords[-1]):
                ends[(round(c[0], -1), round(c[1], -1))].add(s)

    # Addresses: assessor street number + name (no direction) + type -> league.
    a = pd.read_csv(os.path.join(RAW, "assessments.csv"), low_memory=False, dtype={"gpin": str})
    j = pd.read_csv(os.path.join(RAW, "norfolk_parcels_joined.csv"), low_memory=False, dtype={"gpin": str})
    a = a.merge(j[["gpin", "league"]], on="gpin")
    addr = {}
    for r in a[a.property_street_number.notna()].itertuples():
        st = norm_street(f"{r.property_street_name} {r.property_street_type}")
        addr.setdefault((int(r.property_street_number), st), r.league)

    def place(text, project):
        text = "" if pd.isna(text) else str(text)
        if NOT_PLACED.search(text):
            # the project name sometimes says where a citywide-located project is
            text = project
        t = re.sub(r"^(intersection of|at)\s+", "", text.strip(), flags=re.I)
        m = re.match(r"^(\d+)\s+(.+)$", t)
        if m:
            lg = addr.get((int(m.group(1)), norm_street(re.split(r",| suite| ste", m.group(2), flags=re.I)[0])))
            if lg:
                return lg, "address"
        parts = re.split(r"\s+(?:and|&|at)\s+|\s*/\s*", t, flags=re.I)
        if len(parts) >= 2:
            s1, s2 = norm_street(parts[0]), norm_street(re.split(r"\s+from\s+|\s+to\s+", parts[1], flags=re.I)[0])
            for node, ss in ends.items():
                if s1 in ss and s2 in ss:
                    lg = league_at(Point(node))
                    if lg:
                        return lg, "intersection"
        s = norm_street(re.split(r"\s+from\s+|\s+between\s+|\s+-\s+|\(", t, flags=re.I)[0])
        if s in street_league:
            return street_league[s], "street"
        for n in names:   # a league named in the text ("St. Paul's Area", "Ocean View", "Broad Creek")
            core = re.sub(r"\b(civic league|association|neighborhood league)\b", "", n, flags=re.I).strip()
            if len(core) > 4 and re.search(re.escape(core.split(" and ")[0]), text, re.I):
                return n, "league name"
        if re.search(r"downtown", text, re.I):
            return "Downtown Norfolk Civic League", "league name"
        return None, "citywide"

    C = pd.read_csv(CAPEX)
    C = C[C.fund == "general capital"].copy()
    C["kind"] = C.project_name.map(kind_of)
    extra = []
    for (name, fy), parts in SPLITS.items():
        m = (C.project_name == name) & (C.fiscal_year == fy)
        assert m.sum() == 1 and C[m].approved_amount.iloc[0] == sum(p[1] for p in parts), (name, fy)
        for kind, dollars, where in parts:
            r = C[m].iloc[0].copy()
            r["kind"], r["approved_amount"], r["location_text"] = kind, dollars, where or r["location_text"]
            extra.append(r)
        C = C[~m]
    C = pd.concat([C, pd.DataFrame(extra)], ignore_index=True)
    S = C[C.kind != "not streets"].copy()
    got = [place(t, p) for t, p in zip(S.location_text, S.project_name)]
    S["league"] = [g[0] for g in got]
    S["placed_by"] = [g[1] for g in got]
    S["corridor"] = [next((k for k, pat in CORRIDORS.items()
                           if re.search(pat, f"{p} {'' if pd.isna(t) else t}", re.I)), None)
                     for p, t in zip(S.project_name, S.location_text)]
    L = pd.read_csv(os.path.join(OUT, "norfolk_leagues.csv"))
    era = lambda y: (None if pd.isna(y) else "pre-1930" if y < 1930 else "1930–45" if y < 1946 else
                     "1946–70" if y < 1971 else "1971+")
    eras = dict(zip(L.league, L.median_sf_year_built.map(era)))
    homes = dict(zip(L.league, L.housing_units_2020))
    S["era"] = S.league.map(eras)
    S.to_csv(os.path.join(OUT, "norfolk_capex.csv"), index=False)

    amt = S.approved_amount.fillna(0)
    by_year = S.assign(a=amt).pivot_table(index="fiscal_year", columns="kind", values="a", aggfunc="sum",
                                           fill_value=0)
    placed = S[S.league.notna()].assign(a=lambda d: d.approved_amount.fillna(0))
    ok = L[(L.housing_units_2020 >= 150) & (L.taxable_value > 0) & (L.league != "No Civic League")]
    era_homes = collections.Counter()
    for r in ok.itertuples():
        if eras.get(r.league):
            era_homes[eras[r.league]] += r.housing_units_2020
    by_era = {e: {"dollars": float(placed[placed.era == e].a.sum()), "homes": int(era_homes[e]),
                  "per_home": float(placed[placed.era == e].a.sum() / era_homes[e]) if era_homes[e] else None}
              for e in ["pre-1930", "1930–45", "1946–70", "1971+"]}
    top = placed.groupby("league").a.sum().sort_values(ascending=False).head(15)
    corr = S[S.corridor.notna()].assign(a=lambda d: d.approved_amount.fillna(0))
    out = {
        "years": [int(y) for y in by_year.index],
        "by_year": {k: [float(v) for v in by_year[k]] for k in by_year.columns},
        "total": float(amt.sum()), "all_cip": float(pd.read_csv(CAPEX).approved_amount.fillna(0).sum()),
        "placed": float(placed.a.sum()), "citywide": float(S[S.league.isna()].approved_amount.fillna(0).sum()),
        "by_kind": {k: float(v) for k, v in S.assign(a=amt).groupby("kind").a.sum().items()},
        "placed_by": {k: float(v) for k, v in S.assign(a=amt).groupby("placed_by").a.sum().items()},
        "by_era": by_era,
        "top_leagues": [{"league": k, "dollars": float(v), "homes": int(homes.get(k, 0) or 0)} for k, v in top.items()],
        "corridors": [{"corridor": k, "dollars": float(g.a.sum()),
                       "projects": sorted({f"{p} (FY{y})" for p, y, a_ in zip(g.project_name, g.fiscal_year, g.a)
                                           if a_ > 0})}
                      for k, g in corr.groupby("corridor")],
    }
    with open(os.path.join(OUT, "norfolk_capex.json"), "w") as f:
        json.dump(out, f, indent=1, ensure_ascii=False)
    print(json.dumps({k: v for k, v in out.items() if k not in ("by_year", "corridors", "years")}, indent=1,
                     ensure_ascii=False))
    for c in out["corridors"]:
        print(c["corridor"], round(c["dollars"] / 1e6, 2), c["projects"][:8])


if __name__ == "__main__":
    main()
