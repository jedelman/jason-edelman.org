"""Where Hampton Roads' publicly funded work is: every 2024 LODES job, by block, sorted into public and private, and
whether it sits on a base, a shipyard, a state port terminal, a campus or NASA Langley. Used by analyze_public_work.py.

Jason (12-07): "in Hampton Roads, work is a public good. The shipyards, bases, universities, and ports produce most of
the economic activity here, and none of those run without public funding."

  - Jobs: LEHD LODES 8, 2024, Virginia, workplace area characteristics by 2020 block. JT00 is all jobs, JT02 all private
    jobs, JT04 all federal jobs. Public jobs = JT00 - JT02 (federal civilian, state and local government). LODES counts
    jobs covered by unemployment insurance plus federal civilian employees; uniformed military are not in it (BEA's
    county table, in analyze_public_work.py, carries them).
  - Bases: the LODES block crosswalk's military installation field (Census TIGER military areas), so the classification
    is the Census Bureau's own. Norfolk Naval Shipyard and Naval Medical Center Portsmouth are installations too; the
    shipyard is classed as a shipyard.
  - Shipyards, terminals, campuses, NASA Langley: OpenStreetMap footprints (data/raw/osm_anchors/, fetched by
    fetch_public_work.py), named below. The four terminals are the Virginia Port Authority's (Norfolk International,
    Virginia International Gateway, Portsmouth Marine, Newport News Marine). Campuses are split public and private.
  - A block belongs to an anchor if its LODES coordinate falls within 60 m of the footprint.

Not here: BAE Systems' Norfolk ship repair yard and other private yards OSM doesn't map; defense contractors in office
parks; the coal piers (private). So the anchors undercount the work that public money pays for.
"""
import csv
import gzip
import json
import os

from shapely.geometry import LineString, Point, Polygon, shape
from shapely.ops import polygonize, unary_union
from shapely.strtree import STRtree

HERE = os.path.dirname(__file__)
RAW = os.path.join(HERE, "../raw")
SIX = {"51550", "51650", "51700", "51710", "51740", "51810"}       # the cities HRT serves; the router's area
METRO = SIX | {"51800", "51830", "51735", "51199", "51095", "51093", "51073", "51115", "37053", "37073"}  # 2013 CBSA
SHIPYARD_MIL = {"Norfolk Naval Shipyard"}
# OSM ids, by the name they carry: (category, public?)
OSM = {
    15832156: ("shipyard", "Newport News Shipbuilding"), 11291363: ("port", "Norfolk International Terminals"),
    5982721: ("port", "Virginia International Gateway"), 714399535: ("port", "Virginia International Gateway"),
    5986525: ("port", "Portsmouth Marine Terminal"), 351542576: ("port", "Newport News Marine Terminal"),
}
OSM_BY_NAME = {
    "Newport News Shipbuilding": "shipyard", "Marine Hydraulics International": "shipyard", "Lyon Shipyard": "shipyard",
    "Langley Research Center": "nasa",
    "Old Dominion University": "university_public", "Norfolk State University": "university_public",
    "Christopher Newport University": "university_public", "College of William and Mary": "university_public",
    "Eastern Virginia Medical School": "university_public", "Thomas Nelson Community College": "university_public",
    "Tidewater Community College - Norfolk Campus": "university_public",
    "Tidewater Community College - Chesapeake Campus": "university_public",
    "Tidewater Community College - Virginia Beach Campus": "university_public",
    "Tidewater Community College - Portsmouth Campus": "university_public",
    "Tidewater Community College - Regional Automotive Center": "university_public",
    "Tidewater Community College - Center for Workforce Solutions": "university_public",
    "Hampton University": "university_private", "Regent University": "university_private",
    "Batten University": "university_private",
}
LABEL = {"base": "bases", "shipyard": "shipyards", "port": "state port terminals",
         "university_public": "public universities and colleges", "university_private": "private universities",
         "nasa": "NASA Langley"}


def osm_polygons():
    """Footprints from the OSM extracts, as (category, name, polygon)."""
    out = []
    full = {}
    rp = os.path.join(RAW, "osm_anchors", "anchors_rel.json")      # relations again, with their members' geometry
    if os.path.exists(rp):
        full = {e["id"]: e for e in json.load(open(rp))["elements"]}
    seen = set()
    for fn in ("anchors.json", "anchors_2.json"):
        p = os.path.join(RAW, "osm_anchors", fn)
        if not os.path.exists(p):
            continue
        for e in json.load(open(p))["elements"]:
            if (e["type"], e["id"]) in seen:
                continue
            seen.add((e["type"], e["id"]))
            if e["type"] == "relation":
                e = full.get(e["id"], e)
            name = e.get("tags", {}).get("name", "")
            cat = OSM.get(e["id"], (None,))[0] or OSM_BY_NAME.get(name)
            if not cat:
                continue
            if e["type"] == "way":
                pts = [(n["lon"], n["lat"]) for n in e.get("geometry", [])]
                if len(pts) >= 4:
                    g = Polygon(pts).buffer(0)
                else:
                    continue
            else:
                lines = [LineString([(n["lon"], n["lat"]) for n in m["geometry"]]) for m in e.get("members", [])
                         if m.get("geometry") and len(m["geometry"]) >= 2 and m.get("role", "outer") in ("outer", "")]
                polys = list(polygonize(unary_union(lines)))
                if not polys:
                    continue
                g = unary_union(polys).buffer(0)
            out.append((cat, OSM.get(e["id"], (None, name))[1] if e["id"] in OSM else name, g))
    return out


def blocks():
    """Every Virginia block with jobs in 2024: coordinates, county, installation, and its jobs."""
    xw = {}
    with gzip.open(os.path.join(RAW, "lodes17", "va_xwalk.csv.gz"), "rt") as f:
        for r in csv.DictReader(f):
            if r["cty"] in METRO:
                xw[r["tabblk2020"]] = (float(r["blklondd"]), float(r["blklatdd"]), r["cty"], r["milname"] or "")
    jt = {}
    for t in ("JT00", "JT02", "JT04"):
        with gzip.open(os.path.join(RAW, "lodes24", f"va_wac_S000_{t}_2024.csv.gz"), "rt") as f:
            for r in csv.DictReader(f):
                b = r["w_geocode"]
                if b in xw:
                    d = jt.setdefault(b, {})
                    d[t] = int(r["C000"])
                    if t == "JT00":
                        d["shop"] = int(r["CNS07"])
                        d["sectors"] = {k: int(v) for k, v in r.items() if k.startswith("CNS") and v != "0"}
    out = []
    for b, d in jt.items():
        lon, lat, cty, mil = xw[b]
        tot = d.get("JT00", 0)
        out.append(dict(block=b, bg=b[:12], cty=cty, lon=lon, lat=lat, mil=mil, jobs=tot,
                        public=max(tot - d.get("JT02", 0), 0), federal=d.get("JT04", 0), shop=d.get("shop", 0),
                        sectors=d.get("sectors", {})))
    return out


def classify(B, polys=None):
    """Adds 'anchor' (category or None) and 'anchor_name' to each block."""
    polys = osm_polygons() if polys is None else polys
    geoms = [p[2].buffer(0.00055) for p in polys]       # about 60 m
    tree = STRtree(geoms)
    for b in B:
        if b["mil"]:
            b["anchor"] = "shipyard" if b["mil"] in SHIPYARD_MIL else "base"
            b["anchor_name"] = b["mil"]
            continue
        b["anchor"], b["anchor_name"] = None, None
        pt = Point(b["lon"], b["lat"])
        for i in tree.query(pt):
            if geoms[i].contains(pt):
                b["anchor"], b["anchor_name"] = polys[i][0], polys[i][1]
                break
    return B


def public_work(b):
    """Jobs paid for by public money as this study counts them: every public job, plus the private jobs at the
    shipyards and the state's terminals."""
    return b["public"] + (b["jobs"] - b["public"] if b["anchor"] in ("shipyard", "port") else 0)


def bg_weights(B):
    """Destination weights per block group (12-digit GEOID) for the router."""
    W = {k: {} for k in ("all", "public", "federal", "public_work", "anchor", "shop")}
    for b in B:
        if b["cty"] not in SIX:
            continue
        for k, v in (("all", b["jobs"]), ("public", b["public"]), ("federal", b["federal"]),
                     ("public_work", public_work(b)), ("anchor", b["jobs"] if b["anchor"] else 0),
                     ("shop", b["shop"])):
            if v:
                W[k][b["bg"]] = W[k].get(b["bg"], 0) + v
    return W


if __name__ == "__main__":
    B = classify(blocks())
    W = bg_weights(B)
    import collections
    c = collections.Counter()
    for b in B:
        c[(b["anchor"] or "elsewhere")] += b["jobs"]
    print({k: v for k, v in c.most_common()}, "total", sum(c.values()))
    print({k: sum(v.values()) for k, v in W.items()})
