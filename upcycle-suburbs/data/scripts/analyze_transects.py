"""Walks along Norfolk's main streets, measured at the pace of a person on foot.

Each transect is a named street between two cross streets. Every five feet along it, a ray goes out to each side and
records what a person walking there passes: the curb, the sidewalk (or its absence), the parcel line, parking, curb
cuts, and the first building face. Every ten feet on each side, 180 sight lines go out from the sidewalk to see which
buildings are in view. From each point every 100 meters, the walk graph gives what lies within a ten-minute walk:
jobs, the kinds of work, and the shops and services in OpenStreetMap.

Reads data/raw/ (fetch_norfolk.py, fetch_street_life.py), writes data/output/norfolk_transects.json and
study-2/transects.json (the per-station strips the page draws).

    python3 data/scripts/analyze_transects.py

Limits. The base map's buildings are footprints: walls, not windows or doors, so "frontage" here counts buildings and
parcels, not entrances. Sight lines stop only at buildings: trees, fences, parked cars and signs don't block them,
and topography is ignored (Norfolk is flat). Divided roads are walked along one carriageway's centerline, with rays
crossing the median to the far side. OpenStreetMap is volunteer-mapped and uneven (Norfolk has about 1,300 tagged
shops and services), so its counts are a floor and may favor places mappers frequent. Pedestrian crashes are those
that injured or killed a pedestrian, 2016-2025, by the injury counts: the portal's yes/no flags read "Yes" for
nearly every crash from mid-2024 on and can't be used.
"""
import collections
import heapq
import json
import os
import warnings

import numpy as np
import pandas as pd
import shapely
from pyproj import Transformer
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
from shapely import STRtree
from shapely.geometry import LineString, Point, shape

from walkgraph import walk_graph

warnings.filterwarnings("ignore", category=DeprecationWarning)
HERE = os.path.dirname(__file__)
RAW = os.path.join(HERE, "../raw")
OUT = os.path.join(HERE, "../output")
STUDY = os.path.join(HERE, "../../study-2")
PROJ = Transformer.from_crs(4326, 2284, always_xy=True)
M = 3.28084                 # feet per meter
WALK = 1.4 * M              # walking speed, feet per second (1.4 m/s, about 3.1 mph)
STEP = 5                    # feet between ray stations
RAY = 400                   # how far each side ray looks, feet
ISO_STEP = 10               # feet between sight-line positions
ISO_R = 300                 # sight-line reach, feet
ISO_N = 180                 # sight lines per position (every 2 degrees)
SHED = 10 * 60 * 1.4 * M    # a ten-minute walk on the network, feet (840 m)
AT_WALK = 50                # a building face within this many feet of the curb counts as fronting the walk
PROTECTED = {"4WAY", "3WAY", "PEDXWN", "PED1"}   # signals a person can cross at (not flashers, cameras, radar)

# (key, street, place, names on the centerline, from cross street, to cross street)
TRANSECTS = [
    ("granby", "Granby Street", "Downtown", {"GRANBY STREET"}, {"E BRAMBLETON AVENUE"}, {"E MAIN STREET"}),
    ("colley", "Colley Avenue", "Ghent", {"COLLEY AVENUE"}, {"W BRAMBLETON AVENUE"}, {"W 21ST STREET"}),
    ("21st", "21st Street", "Ghent", {"W 21ST STREET"}, {"HAMPTON BOULEVARD"}, {"GRANBY STREET"}),
    ("pleasant", "Pleasant Avenue", "East Beach", {"PLEASANT AVENUE"}, {"21ST BAY STREET"}, {"BAY POINT DRIVE"}),
    ("brambleton", "Brambleton Avenue", "Between Ghent and downtown",
     {"W BRAMBLETON AVENUE", "E BRAMBLETON AVENUE"}, {"COLLEY AVENUE"}, {"GRANBY STREET"}),
    ("military", "North Military Highway", "Military Circle", {"N MILITARY HIGHWAY"}, {"POPLAR HALL DRIVE"},
     {"LOWERY ROAD"}),
    ("vbb", "Virginia Beach Boulevard", "Military Circle", {"E VIRGINIA BEACH BOULEVARD"}, {"RABY ROAD"},
     {"POPLAR HALL DRIVE"}),
    ("chesapeake", "Chesapeake Boulevard", "Norview to Little Creek", {"CHESAPEAKE BOULEVARD"}, {"NORVIEW AVENUE"},
     {"E LITTLE CREEK ROAD"}),
]
SECTORS = [f"CNS{i:02d}" for i in range(1, 21)]   # LODES's twenty NAICS sectors


def load(name, fields=()):
    feats = [f for f in json.load(open(os.path.join(RAW, f"{name}.geojson")))["features"] if f.get("geometry")]
    geoms = np.array([shape(f["geometry"]) for f in feats])
    geoms = shapely.transform(geoms, lambda c: np.column_stack(PROJ.transform(c[:, 0], c[:, 1])))
    props = [{k: f["properties"].get(k) for k in fields} for f in feats]
    return geoms, props


def route(segs, props, names, a, b):
    """Shortest path along the named street between its crossings with streets a and b. Other streets cost four
    times their length, so a small gap in the named street (a green, a split) is bridged the short way."""
    key = lambda c: (round(c[0]), round(c[1]))
    adj = collections.defaultdict(list)
    at = collections.defaultdict(set)
    for i, (g, p) in enumerate(zip(segs, props)):
        u, v = key(g.coords[0]), key(g.coords[-1])
        w = g.length * (1 if p["FULLNAME"] in names else 4)
        adj[u].append((v, w, i))
        adj[v].append((u, w, i))
        at[u].add(p["FULLNAME"])
        at[v].add(p["FULLNAME"])
    starts = [n for n, s in at.items() if s & names and s & a]
    ends = {n for n, s in at.items() if s & names and s & b}
    best = None
    for s in starts:
        dist, prev, pq = {s: 0.0}, {}, [(0.0, s)]
        while pq:
            d, u = heapq.heappop(pq)
            if d > dist[u] or (best and d > best[0]):
                continue
            if u in ends:
                path, x = [], u
                while x != s:
                    x, i = prev[x]
                    path.append(i)
                best = (d, path[::-1], s)
                break
            for v, w, i in adj[u]:
                if d + w < dist.get(v, 1e18):
                    dist[v], prev[v] = d + w, (u, i)
                    heapq.heappush(pq, (d + w, v))
    _, path, s = best
    coords, cur = [], s
    for i in path:
        cs = list(segs[i].coords)
        if key(cs[0]) != cur:
            cs = cs[::-1]
        coords.extend(cs if not coords else cs[1:])
        cur = key(cs[-1])
    return LineString(coords), path


def first_hits(rays, origins, geoms, tree):
    """For each ray, every geometry it crosses: (ray index, geometry index, entry distance, exit distance)."""
    ri, gi = tree.query(rays, predicate="intersects")
    if not len(ri):
        return ri, gi, np.array([]), np.array([])
    inter = shapely.intersection(rays[ri], geoms[gi])
    d0 = shapely.distance(origins[ri], inter)
    # exit distance: the farthest point of the crossing along the ray
    d1 = shapely.hausdorff_distance(origins[ri], inter)
    return ri, gi, d0, d1


def intervals(rays, origins, geoms, tree):
    """Each ray's crossings of a polygon layer as (ray, start, end) pieces, for layers whose polygons a ray can
    cross more than once (pavement around a median)."""
    ri, gi = tree.query(rays, predicate="intersects")
    out = []
    if not len(ri):
        return out
    inter = shapely.intersection(rays[ri], geoms[gi])
    for r, g in zip(ri, inter):
        for part in shapely.get_parts(g):
            if part.geom_type != "LineString" or part.is_empty:
                continue
            cs = np.asarray(part.coords)
            o = np.asarray(origins[r].coords[0])
            d = np.hypot(cs[:, 0] - o[0], cs[:, 1] - o[1])
            out.append((r, d.min(), d.max()))
    return out


def runs(ids, ok):
    """How many distinct runs of the same id there are where ok holds: parcels or buildings passed in order."""
    good = ok & (ids >= 0)
    return int(np.sum(good[1:] & ((ids[1:] != ids[:-1]) | ~good[:-1])) + good[0])


def storefronts(parcels, pprops):
    """Business licenses opened since 2019 at storefront addresses: matched to a parcel by street number, name and
    type, kept when the parcel isn't a home and the license isn't a contractor, event, mail-order or home-care trade.
    Returns points and kinds (the license's NAICS description)."""
    TYPES = {"AVE": "AV", "LN": "LA", "TER": "TERR", "PKY": "PKWY"}
    DIRS = {"N", "S", "E", "W", "EAST", "WEST", "NORTH", "SOUTH"}
    a = pd.read_csv(os.path.join(RAW, "assessments.csv"), low_memory=False, dtype={"gpin": str})
    j = pd.read_csv(os.path.join(RAW, "norfolk_parcels_joined.csv"), low_memory=False, dtype={"gpin": str})
    a = a.merge(j[["gpin", "use", "x", "y"]], on="gpin")
    a = a[a.property_street_number.notna()]
    addr = {}
    for r in a.itertuples():
        k = (int(r.property_street_number), str(r.property_street_name).upper(), str(r.property_street_type).upper())
        addr.setdefault(k, (r.use, r.x, r.y))
    lic = pd.read_csv(os.path.join(RAW, "licenses.csv"))
    skip = ("Special Event", "No BL Req", "Contractor", "Janitorial", "Vacation Rental", "Web & Mail", "Internet & Mail",
            "Home Health", "Landscaping", "Transportation", "Food Truck", "Mobile", "Peddler", "Itinerant")
    homes = {"Single Family - Detached", "Single Family - Attached", "Duplex", "Triplex", "Fourplex", "Condominium",
             "Co-op", "Residential"}
    out = []
    for r in lic.itertuples():
        t = str(r.location_address).upper().split()
        if len(t) < 3 or not t[0].isdigit() or any(x in str(r.naics) for x in skip):
            continue
        t = t[:-1]                                         # the ZIP
        for u in ("STE", "SUITE", "UNIT", "APT", "#", "BLDG", "FL"):
            if u in t:
                t = t[:t.index(u)]
        num, rest = int(t[0]), [x for x in t[1:] if x not in DIRS]
        if len(rest) < 2:
            continue
        hit = addr.get((num, " ".join(rest[:-1]), TYPES.get(rest[-1], rest[-1])))
        if hit and hit[0] not in homes:
            out.append((hit[1], hit[2], r.naics))
    return pd.DataFrame(out, columns=["x", "y", "kind"])


def main():
    G, nodes, main_ids, segs, sprops, info = walk_graph()
    kd = cKDTree(nodes[main_ids])

    print("loading layers")
    parcels, pprops = load("parcels", ("GPIN",))
    pavement, _ = load("pavement")
    buildings, _ = load("buildings", ("OBJECTID", "YR_BUILT"))
    parking, _ = load("parking")
    driveways, _ = load("driveways")
    sidewalks, _ = load("sidewalk_areas")
    service, _ = load("osm_service")
    signals, sgprops = load("signals", ("UNITTYPE",))
    trees = {k: STRtree(v) for k, v in (("parcels", parcels), ("pavement", pavement), ("buildings", buildings),
                                         ("parking", parking), ("driveways", driveways), ("sidewalks", sidewalks),
                                         ("service", service))}
    shapely.prepare(pavement)
    stores = storefronts(parcels, pprops)
    stores["node"] = main_ids[kd.query(stores[["x", "y"]].to_numpy())[1]]
    stores_at = collections.defaultdict(list)
    for nd, kind in zip(stores.node, stores.kind):
        stores_at[nd].append(kind)
    print(f"storefront licenses placed: {len(stores)}")

    # Jobs by sector, snapped to the walk graph the same way analyze_mixture.py does.
    blocks = pd.read_csv(os.path.join(RAW, "census_blocks_2020.csv"), dtype={"GEOID": str})
    bx, by = PROJ.transform(blocks.INTPTLON.to_numpy(float), blocks.INTPTLAT.to_numpy(float))
    blocks["node"] = main_ids[kd.query(np.column_stack([bx, by]))[1]]
    lodes = pd.read_csv(os.path.join(RAW, "lodes_wac_2023.csv"), dtype={"w_geocode": str})
    lodes = lodes.merge(blocks[["GEOID", "node"]], left_on="w_geocode", right_on="GEOID")
    n = info["nodes"]
    sector_at = np.zeros((len(SECTORS), n))
    for j, c in enumerate(SECTORS):
        sector_at[j] = np.bincount(lodes.node, weights=lodes[c], minlength=n)
    osm = pd.read_csv(os.path.join(RAW, "osm_places.csv"), keep_default_na=False)
    ox, oy = PROJ.transform(osm.lon.to_numpy(float), osm.lat.to_numpy(float))
    osm["node"] = main_ids[kd.query(np.column_stack([ox, oy]))[1]]
    osm["kind"] = [next((f"{k}={r[k]}" for k in ("shop", "amenity", "craft", "leisure", "office") if r[k]), "")
                   for _, r in osm.iterrows()]
    osm = osm[~osm.kind.isin(["shop=vacant", "amenity=place_of_worship"])]
    places_at = collections.defaultdict(list)
    for nd, kind in zip(osm.node, osm.kind):
        places_at[nd].append(kind)

    crash = pd.read_csv(os.path.join(RAW, "crashes.csv"))
    crash["year"] = pd.to_datetime(crash.datetime).dt.year
    crash["ped"] = crash.number_of_pedestrians_injured.fillna(0) + crash.number_of_pedestrian_fatalities.fillna(0)
    crash = crash[(crash.ped > 0) & crash.year.between(2016, 2025) & crash.latitude.notna()]
    cx, cy = PROJ.transform(crash.longitude.to_numpy(float), crash.latitude.to_numpy(float))
    crash_pts = shapely.points(cx, cy)
    studies = pd.read_csv(os.path.join(RAW, "speed_studies.csv")).dropna(subset=["latitude"])
    sx, sy = PROJ.transform(studies.longitude.to_numpy(float), studies.latitude.to_numpy(float))
    study_pts = shapely.points(sx, sy)

    results, strips = [], {}
    for key, street, place, names, a, b in TRANSECTS:
        line, path = route(segs, sprops, names, a, b)
        L = line.length
        print(f"{key}: {L / 5280:.2f} mi")
        speed = sum(sprops[i]["SPEEDLIMIT"] * segs[i].length for i in path if sprops[i]["SPEEDLIMIT"]) / \
            sum(segs[i].length for i in path if sprops[i]["SPEEDLIMIT"])

        # Ray stations: point, unit tangent, and a ray to each side; and whether the road is divided there.
        s = np.arange(STEP / 2, L, STEP)
        cum = np.cumsum([segs[i].length for i in path])
        divided = np.array([sprops[path[j]]["ONEWAY"] == 2 for j in np.minimum(np.searchsorted(cum, s), len(path) - 1)])
        p = shapely.line_interpolate_point(line, s)
        pa = shapely.line_interpolate_point(line, np.clip(s - 2.5, 0, L))
        pb = shapely.line_interpolate_point(line, np.clip(s + 2.5, 0, L))
        P, A, B = shapely.get_coordinates(p), shapely.get_coordinates(pa), shapely.get_coordinates(pb)
        t = B - A
        t /= np.linalg.norm(t, axis=1)[:, None]
        normals = {"left": np.column_stack([-t[:, 1], t[:, 0]]), "right": np.column_stack([t[:, 1], -t[:, 0]])}
        side_out, strip = {}, {}
        for side, nv in normals.items():
            ends = P + nv * RAY
            rays = shapely.linestrings(np.stack([P, ends], axis=1))
            origins = p
            k = len(s)
            # the parcel line: where the ray first enters a parcel
            ri, gi, d0, _ = first_hits(rays, origins, parcels, trees["parcels"])
            dp = np.full(k, np.inf)
            pid = np.full(k, -1)
            for r, g, d in zip(ri, gi, d0):
                if d < dp[r]:
                    dp[r], pid[r] = d, g
            # the curb: follow the pavement out from the centerline, across a median on a divided road (gaps up
            # to 60 feet) but not across a planting strip to some other pavement on an undivided one
            pieces = collections.defaultdict(list)
            for r, x0, x1 in intervals(rays, origins, pavement, trees["pavement"]):
                pieces[r].append((x0, x1))
            curb = np.full(k, np.nan)
            for r, iv in pieces.items():
                iv.sort()
                if iv[0][0] > 15:
                    continue
                gap = 60 if divided[r] else 3
                end = iv[0][1]
                for x0, x1 in iv[1:]:
                    if x0 - end > gap:
                        break
                    end = max(end, x1)
                curb[r] = end
            # the first building face
            ri, gi, d0, _ = first_hits(rays, origins, buildings, trees["buildings"])
            db = np.full(k, np.inf)
            bid = np.full(k, -1)
            for r, g, d in zip(ri, gi, d0):
                if d < db[r]:
                    db[r], bid[r] = d, g
            # parking between the curb and the building (or 300 feet past the curb when there's no building)
            park = np.zeros(k)
            for r, x0, x1 in intervals(rays, origins, parking, trees["parking"]):
                c = 0 if np.isnan(curb[r]) else curb[r]
                lo, hi = max(x0, c), min(x1, db[r], c + 300)
                if hi > lo:
                    park[r] += hi - lo
            # the sidewalk: a sidewalk polygon between the curb and just past the parcel line; the walker is at
            # its middle, or four feet off the curb where there is none
            sw = np.full(k, np.nan)
            for r, x0, x1 in intervals(rays, origins, sidewalks, trees["sidewalks"]):
                c = 0 if np.isnan(curb[r]) else curb[r]
                top = dp[r] + 25 if np.isfinite(dp[r]) else c + 40
                if x1 >= c - 3 and x0 <= top and (np.isnan(sw[r]) or x0 < sw[r]):
                    sw[r] = (max(x0, c) + x1) / 2
            # Stations in an intersection (no parcel within reach, or pavement running past the parcel line) are
            # crossings, not frontage; they count toward length but not toward the frontage shares.
            front = np.isfinite(dp) & ~np.isnan(curb) & (curb <= dp + 5)
            setback = db - np.where(np.isnan(curb), 0, curb)
            fronting = front & (setback <= AT_WALK)
            walker = np.where(np.isnan(sw), np.where(np.isnan(curb), 20, curb + 4), sw)
            walker = pd.Series(walker).rolling(9, center=True, min_periods=1).median().to_numpy()
            # Curb cuts: where a driveway polygon (house driveways, from the city) or an OpenStreetMap service road
            # (shopping-center entrances, drive aisles, alleys) crosses the walker's line; one per 25 feet.
            ri, gi, d0, _ = first_hits(rays, origins, driveways, trees["driveways"])
            cut_s = []
            for r, d in zip(ri, d0):
                c = 0 if np.isnan(curb[r]) else curb[r]
                top = dp[r] + 15 if np.isfinite(dp[r]) else c + 40
                if c - 5 <= d <= top:
                    cut_s.append(s[r])
            wline = LineString(P + nv * walker[:, None])
            for g in service[trees["service"].query(wline, predicate="intersects")]:
                for pt in shapely.get_parts(shapely.intersection(wline, g)):
                    if pt.geom_type == "Point":
                        cut_s.append(wline.project(pt) * L / wline.length)
            cuts = []
            for x in sorted(cut_s):
                if not cuts or x - cuts[-1] > 25:
                    cuts.append(x)
            dw = np.zeros(k, bool)
            dw[np.clip(np.searchsorted(s, cuts), 0, k - 1)] = True
            side_out[side] = {
                "frontage_share": float(front.mean()),
                "parcels_per_100m": runs(pid, front) / (L / M) * 100,
                "buildings_at_walk_per_100m": runs(np.where(fronting, bid, -1), fronting) / (L / M) * 100,
                "building_at_walk_share": float(fronting[front].mean()),
                "setback_median_ft": float(np.median(setback[front & np.isfinite(setback)])) if
                (front & np.isfinite(setback)).any() else None,
                "no_building_share": float((~np.isfinite(db[front])).mean()),
                "parking_share": float((park[front] >= 20).mean()),
                "driveways_per_100m": len(cuts) / (L / M) * 100,
                "sidewalk_share": float((~np.isnan(sw[front])).mean()),
                "curb_ft_median": float(np.nanmedian(curb[front])),
            }
            strip[side] = {"bldg": np.where(front & np.isfinite(setback), np.minimum(setback, 400), -1),
                           "park": park >= 20, "dw": dw, "sw": ~np.isnan(sw), "front": front,
                           "walker": walker, "curb": curb}

            # Sight lines from the walker's place on this side, every ISO_STEP feet.
            iso_i = np.arange(0, len(s), ISO_STEP // STEP)
            W = P[iso_i] + nv[iso_i] * walker[iso_i][:, None]
            ang = np.linspace(0, 2 * np.pi, ISO_N, endpoint=False)
            dirs = np.column_stack([np.cos(ang), np.sin(ang)])
            starts = np.repeat(W, ISO_N, axis=0)
            stops = starts + np.tile(dirs, (len(W), 1)) * ISO_R
            srays = shapely.linestrings(np.stack([starts, stops], axis=1))
            sorig = shapely.points(starts)
            ri, gi, d0, _ = first_hits(srays, sorig, buildings, trees["buildings"])
            hit_d = np.full(len(srays), float(ISO_R))
            hit_b = np.full(len(srays), -1)
            order = np.argsort(d0)[::-1]                   # nearest last, so it wins the assignment
            hit_d[ri[order]] = d0[order]
            hit_b[ri[order]] = gi[order]
            # a ray that starts inside a building (a walker point that landed on a wall) sees nothing
            inside = d0 == 0
            hit_b[ri[inside]] = -1
            hit_d = hit_d.reshape(len(W), ISO_N)
            hit_b = hit_b.reshape(len(W), ISO_N)
            seen = [set(r[r >= 0].tolist()) for r in hit_b]
            first, total = set(), []
            for v in seen:
                total.append(len(v - first))
                first |= v
            secs = ISO_STEP / WALK
            lag = max(1, round(10 / secs))                  # positions ten seconds apart
            turn = [1 - len(seen[i] & seen[i + lag]) / len(seen[i] | seen[i + lag])
                    for i in range(len(seen) - lag) if seen[i] | seen[i + lag]]
            area = 0.5 * np.sum(hit_d ** 2, axis=1) * (2 * np.pi / ISO_N)   # isovist area, square feet
            mins = L / WALK / 60
            side_out[side].update({
                "buildings_seen": len(first),
                "new_buildings_per_min": len(first) / mins,
                "view_turnover_10s": float(np.mean(turn)) if turn else None,
                "open_sightline_share": float((hit_b < 0).mean()),
                "view_acres": float(np.mean(area) / 43560),
                "buildings_in_view": float(np.mean([len(v) for v in seen])),
            })
            strip[side]["new"] = np.array(total)

        # Ten-minute walksheds every 100 meters.
        st = np.arange(0, L + 1, 100 * M)
        sp = shapely.get_coordinates(shapely.line_interpolate_point(line, st))
        src = main_ids[kd.query(sp)[1]]
        D = dijkstra(G, indices=src, limit=SHED)
        sheds = []
        for row in D:
            reach = np.flatnonzero(np.isfinite(row))
            jobs = sector_at[:, reach].sum(axis=1)
            tot = jobs.sum()
            pr = jobs[jobs > 0] / tot if tot else np.array([1.0])
            kinds = collections.Counter(k for nd in reach for k in places_at.get(nd, ()))
            opened = collections.Counter(k for nd in reach for k in stores_at.get(nd, ()))
            sheds.append({"jobs": tot, "sectors_eff": float(np.exp(-(pr * np.log(pr)).sum())),
                          "sectors": int((jobs >= 50).sum()), "shop_jobs": jobs[6] + jobs[17],
                          "kinds": len(kinds), "places": sum(kinds.values()),
                          "opened_kinds": len(opened), "opened": sum(opened.values())})
        sheds = pd.DataFrame(sheds)

        # Crossings, signals, crashes, measured speeds.
        buf = line.buffer(100)
        sig = [i for i in STRtree(signals).query(buf, predicate="intersects")
               if sgprops[i]["UNITTYPE"] in PROTECTED]
        sig_s = sorted({round(line.project(signals[i]), -1) for i in sig})
        sig_s = [x for j, x in enumerate(sig_s) if j == 0 or x - sig_s[j - 1] > 150]   # one per intersection
        gaps = np.diff(sig_s) if len(sig_s) > 1 else np.array([])
        inter_nodes = set()
        nk = lambda c: (round(c[0]), round(c[1]))
        on = {nk(c) for i in path for c in (segs[i].coords[0], segs[i].coords[-1])}
        for g, pr_ in zip(segs, sprops):
            if pr_["FULLNAME"] in names:
                continue
            for c in (g.coords[0], g.coords[-1]):
                if nk(c) in on:
                    inter_nodes.add(round(line.project(Point(c)), -1))
        cross_s = sorted(inter_nodes)
        cross_s = [x for j, x in enumerate(cross_s) if j == 0 or x - cross_s[j - 1] > 60]
        ped = int(np.sum(shapely.intersects(buf, crash_pts)))
        ped_dead = int(crash[shapely.intersects(buf, crash_pts)].number_of_pedestrian_fatalities.fillna(0).sum())
        meas = studies[shapely.intersects(line.buffer(300), study_pts)]
        crossing = None
        lc, rc = strip["left"]["curb"], strip["right"]["curb"]
        ok = strip["left"]["front"] & strip["right"]["front"]
        if ok.any():
            crossing = float(np.nanmedian((lc + rc)[ok]))

        both = lambda k: float(np.mean([side_out[x][k] for x in side_out if side_out[x][k] is not None]))
        res = {
            "key": key, "street": street, "place": place,
            "from": " ".join(w.capitalize() for w in sorted(a)[0].split()),
            "to": " ".join(w.capitalize() for w in sorted(b)[0].split()),
            "length_ft": L, "miles": L / 5280, "minutes": L / WALK / 60,
            "posted_mph": speed,
            "crossing_ft": crossing,
            "protected_crossings": len(sig_s),
            "protected_spacing_ft": L / len(sig_s) if sig_s else None,
            "longest_gap_ft": float(gaps.max()) if len(gaps) else None,
            "intersections": len(cross_s),
            "block_ft": L / max(1, len(cross_s) - 1),
            "ped_crashes_2016_2025": ped, "ped_deaths_2016_2025": ped_dead,
            "ped_crashes_per_mile_year": ped / (L / 5280) / 10,
            "measured_85th_mph": [float(x) for x in meas._85th_percentile_speed.dropna()],
            "shed_jobs": float(sheds.jobs.median()), "shed_sectors": float(sheds.sectors.median()),
            "shed_sectors_eff": float(sheds.sectors_eff.median()),
            "shed_opened": float(sheds.opened.median()), "shed_opened_kinds": float(sheds.opened_kinds.median()),
            "shed_shop_jobs": float(sheds.shop_jobs.median()), "shed_kinds": float(sheds.kinds.median()),
            "shed_places": float(sheds.places.median()),
            "sides": side_out,
        }
        for k in side_out["left"]:
            if isinstance(side_out["left"][k], (int, float)):
                res[k] = both(k)
        # One minute of walking, compounded: what a person passes and sees in sixty seconds at 1.4 m/s.
        per_min = WALK * 60 / M / 100          # hundreds of meters per minute
        res["per_minute"] = {
            "parcels": res["parcels_per_100m"] * per_min,
            "buildings_at_walk": res["buildings_at_walk_per_100m"] * per_min,
            "new_buildings_in_view": res["new_buildings_per_min"],
            "curb_cuts": res["driveways_per_100m"] * per_min,
            "seconds_beside_parking": res["parking_share"] * res["frontage_share"] * 60,
            "seconds_without_sidewalk": (1 - res["sidewalk_share"]) * res["frontage_share"] * 60,
        }
        res["seconds_per_new_building"] = 60 / res["new_buildings_per_min"] if res["new_buildings_per_min"] else None
        res["seconds_per_new_building_at_limit"] = (res["seconds_per_new_building"] * WALK /
                                                    (speed * 5280 / 3600)) if res["seconds_per_new_building"] else None
        results.append(res)
        strips[key] = {
            "street": street, "place": place, "length_ft": L, "step": STEP * 2, "mph": speed,
            "signals": [float(x) for x in sig_s], "crossings": [float(x) for x in cross_s],
            # curb to curb, every ten feet, where both sides front parcels (else -1)
            "width": [int(round(x)) if ok[i] else -1 for i, x in enumerate(lc + rc)][::2],
            "sides": {sd: {
                "bldg": [int(x) for x in v["bldg"][::2]],
                "park": "".join("1" if x else "0" for x in v["park"][::2]),
                "dw": "".join("1" if x else "0" for x in v["dw"][::2]),
                "sw": "".join("1" if x else "0" for x in v["sw"][::2]),
                "front": "".join("1" if x else "0" for x in v["front"][::2]),
                "curb": [int(round(x)) if np.isfinite(x) else -1 for x in v["curb"][::2]],
                "new": [int(x) for x in v["new"]],
            } for sd, v in strip.items()},
        }

    os.makedirs(STUDY, exist_ok=True)
    with open(os.path.join(OUT, "norfolk_transects.json"), "w") as f:
        json.dump(json.loads(json.dumps(results, default=float), parse_constant=lambda c: None), f, indent=1)
    with open(os.path.join(STUDY, "transects.json"), "w") as f:
        json.dump({"transects": results, "strips": strips}, f, separators=(",", ":"), default=float)
    cols = ["key", "miles", "posted_mph", "crossing_ft", "parcels_per_100m", "buildings_at_walk_per_100m",
            "setback_median_ft", "parking_share", "driveways_per_100m", "sidewalk_share", "new_buildings_per_min",
            "view_turnover_10s", "view_acres", "protected_spacing_ft", "ped_crashes_per_mile_year", "shed_jobs",
            "shed_sectors", "shed_shop_jobs", "shed_kinds", "shed_opened", "shed_opened_kinds"]
    print(pd.DataFrame(results)[cols].round(2).to_string(index=False))


if __name__ == "__main__":
    main()
