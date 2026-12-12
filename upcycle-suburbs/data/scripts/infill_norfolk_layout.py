"""Norfolk alone, if the money works: who lives where, what is within their walk, and the streets with no parked cars.

Jason, 12-12: "What would the new city layout be if we can figure out financing? How many people, where, and what are
their lives like? No street parking anymore - how does that alter the grid?"

Reads the infill model's last step (infill_norfolk_state.npz, from `infill_norfolk.py score`): the same Norfolk residents,
with those on blocks that fail the car-free test moved into courtyard buildings on the lots.

  people     where Norfolk's residents live today and after: squares lived on, people a square mile where they live,
             the neighbourhoods (civic leagues, by the parcels on each square) people arrive in and leave.
  walk       the people within a 15-minute walk (the 928 m disc of density_viability.py, Norfolk's neighbours as they
             are today) and the kinds of place that many people keep open (each kind's threshold from
             density_viability.json): the median resident, today and after.
  streets    how wide Norfolk's streets are, curb to curb, measured on the City's pavement layer: a cut across the street
             every 50 m along each centreline, from the centreline to the pavement's edge on each side. What dropping
             parking frees is the width beyond the fire code's 20 feet, on local streets, by where they lie.
  map        today and after, people on each 400 m block, with the blocks people leave marked.

Run, from data/, after `python3 scripts/infill_norfolk.py score`: python3 scripts/infill_norfolk_layout.py
"""
import collections
import csv
import json
import os
import sys

import numpy as np
import pyproj
import shapely
from shapely.geometry import shape

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import twin
import infill_norfolk as IN
from unsprawl_spectra import unpack, walkshed, wpct

RAW, OUT = IN.RAW, IN.OUT
F = twin.FRAMES["hr"]
SERVICES = ("todays_buses", "every_15_minutes")
SQ_KM2 = twin.CELL_KM ** 2
SQMI_KM2 = 2.589988
FT_KM = 3280.84
FIRE_FT = 20.0             # International Fire Code 503.2.1: "an unobstructed width of not less than 20 feet"
STEP_KM, END_KM, REACH_KM = 0.050, 0.015, 0.030
LOCAL, THROUGH = {6}, {3, 4, 5}
ACRE_FT2 = 43_560.0


def km(geom):
    return shapely.transform(geom, lambda a: np.c_[twin.to_km(F, a[:, 0], a[:, 1])])


def square(x, y, shape_):
    cx, cy = twin.cell_of(np.asarray(x), np.asarray(y))
    ok = (cx >= 0) & (cx < shape_[1]) & (cy >= 0) & (cy < shape_[0])
    return cy, cx, ok


def leagues(shape_):
    """Each square's civic league: the league most of its parcels name."""
    T = pyproj.Transformer.from_crs(2284, 4326, always_xy=True)
    count = collections.defaultdict(collections.Counter)
    with open(os.path.join(RAW, "norfolk_parcels_joined.csv"), newline="") as fh:
        rows = [r for r in csv.DictReader(fh) if r["x"] and r["y"]]
    lon, lat = T.transform(np.array([float(r["x"]) for r in rows]), np.array([float(r["y"]) for r in rows]))
    x, y = twin.to_km(F, lon, lat)
    cy, cx, ok = square(x, y, shape_)
    for r, a, b, k in zip(rows, cy, cx, ok):
        if k:
            n = r["league"] or ""
            count[(a, b)]["(no civic league)" if not n or n.lower() == "no civic league" else n] += 1
    return {k: v.most_common(1)[0][0] for k, v in count.items()}


def widths():
    """Curb-to-curb width of each street, every 50 m, on the City's pavement layer."""
    pav = [km(shape(f["geometry"])) for f in json.load(open(os.path.join(RAW, "pavement.geojson")))["features"]]
    pav = shapely.union_all([p.buffer(0) for p in pav])
    shapely.prepare(pav)
    segs = []
    for poly in shapely.get_parts(pav):
        for ring in shapely.get_rings(poly):
            c = shapely.get_coordinates(ring)
            segs.append(np.c_[c[:-1], c[1:]])
    S = np.vstack(segs)
    tree = shapely.STRtree(shapely.linestrings(S.reshape(-1, 2, 2)))
    pts, cls = [], []
    for ft in json.load(open(os.path.join(RAW, "streets.geojson")))["features"]:
        v = ft["properties"].get("VDOT")
        if not ft["geometry"] or v not in LOCAL | THROUGH:
            continue
        for part in shapely.get_parts(km(shape(ft["geometry"]))):
            L = part.length
            if L < 2 * END_KM + 0.001:
                continue
            d = np.arange(END_KM + STEP_KM / 2, L - END_KM, STEP_KM)
            if not len(d):
                d = np.array([L / 2])
            a = shapely.get_coordinates(shapely.line_interpolate_point(part, d))
            b = shapely.get_coordinates(shapely.line_interpolate_point(part, np.minimum(d + 0.002, L)))
            c = shapely.get_coordinates(shapely.line_interpolate_point(part, np.maximum(d - 0.002, 0)))
            t = b - c
            n = np.c_[-t[:, 1], t[:, 0]] / np.maximum(np.hypot(*t.T), 1e-9)[:, None]
            w = np.full(len(d), STEP_KM) if len(d) > 1 or L >= 2 * END_KM + STEP_KM else np.array([L])
            for p, q, ww in zip(a, n, w):
                pts.append((p[0], p[1], q[0], q[1], ww)); cls.append(v)
    P = np.array(pts); cls = np.array(cls)
    inside = shapely.contains_xy(pav, P[:, 0], P[:, 1])
    P, cls = P[inside], cls[inside]
    A = P[:, :2] - P[:, 2:4] * REACH_KM
    B = P[:, :2] + P[:, 2:4] * REACH_KM
    cuts = shapely.linestrings(np.stack([A, B], 1))
    ti, si = tree.query(cuts, predicate="intersects")
    # where each cut meets each pavement edge, as a signed distance from the centreline
    p, r = A[ti], B[ti] - A[ti]
    q, s = S[si, :2], S[si, 2:] - S[si, :2]
    den = r[:, 0] * s[:, 1] - r[:, 1] * s[:, 0]
    ok = np.abs(den) > 1e-15
    u = np.where(ok, ((q - p)[:, 0] * s[:, 1] - (q - p)[:, 1] * s[:, 0]) / np.where(ok, den, 1), np.nan)
    off = (u - 0.5) * 2 * REACH_KM
    left = np.full(len(P), -np.inf); right = np.full(len(P), np.inf)
    neg = ok & (off < 0); pos = ok & (off > 0)
    np.maximum.at(left, ti[neg], off[neg])
    np.minimum.at(right, ti[pos], off[pos])
    good = np.isfinite(left) & np.isfinite(right)
    return P[good], cls[good], (right - left)[good] * FT_KM


def main():
    Z = np.load(os.path.join(OUT, "infill_norfolk_state.npz"))
    nf = Z["norfolk"]; res = Z["residents"].astype(float); base = Z["on_base"].astype(float)
    shape_ = nf.shape
    U = json.load(open(os.path.join(HERE, "..", "..", "unsprawl-hr", "unsprawl.json")))
    region = unpack(U["today"]["pop"], np.uint16, shape_).astype(float) / U["pop_scale"]
    outside = np.where(nf, 0.0, region)
    V = json.load(open(os.path.join(OUT, "density_viability.json")))
    kinds = sorted(((k["threshold_walk_people"], k["kind"], k["group"]) for k in V["kinds"] if k["threshold_walk_people"]))
    thr = np.array([t for t, _, _ in kinds])
    names = leagues(shape_)
    J = json.load(open(os.path.join(OUT, "infill_norfolk.json")))
    G = json.load(open(os.path.join(OUT, "infill_norfolk_city.json")))

    lay = {"today": res}
    for s in SERVICES:
        lay[s] = res - Z[f"{s}_leave"] + Z[f"{s}_new"]
    out = {"what": "Norfolk alone, if the money works: who lives where, their walk, and the streets with no parked cars.",
           "kinds_in_the_ladder": len(kinds), "layouts": {}}
    walk = {}
    for name, p in lay.items():
        W = walkshed(outside + p + base)
        m = nf & (p > 0.5)
        w, pw = W[m], p[m]
        kept = np.searchsorted(thr, w, side="right")
        walk[name] = (W, kept, m, p)
        lived = int(m.sum())
        out["layouts"][name] = {
            "residents_off_the_base": float(p[nf].sum()), "squares_lived_on": lived,
            "square_miles_lived_on": lived * SQ_KM2 / SQMI_KM2,
            "people_a_square_mile_where_they_live": float(pw.sum()) / (lived * SQ_KM2 / SQMI_KM2),
            "people_within_a_15_minute_walk": wpct(w, pw),
            "kinds_of_place_a_walk_keeps_open": wpct(kept.astype(float), pw),
            "share_with_each_kind": {k: float(pw[w >= t].sum() / pw.sum()) for t, k, _ in kinds}}
    t50 = out["layouts"]["today"]["people_within_a_15_minute_walk"]["p50"]
    for s in SERVICES:
        a50 = out["layouts"][s]["people_within_a_15_minute_walk"]["p50"]
        out["layouts"][s]["kinds_the_median_resident_gains"] = [k for t, k, _ in kinds if t50 < t <= a50]
        out["layouts"][s]["kinds_still_out_of_reach_for_the_median_resident"] = [k for t, k, _ in kinds if t > a50]
        # who moves: arrivals and departures by civic league
        arr, dep = collections.Counter(), collections.Counter()
        for a, b in zip(*np.nonzero(Z[f"{s}_new"] > 0)):
            arr[names.get((a, b), "(no civic league)")] += float(Z[f"{s}_new"][a, b])
        for a, b in zip(*np.nonzero(Z[f"{s}_leave"] > 0)):
            dep[names.get((a, b), "(no civic league)")] += float(Z[f"{s}_leave"][a, b])
        stays = collections.Counter()
        for a, b in zip(*np.nonzero(nf & (res > 0))):
            stays[names.get((a, b), "(no civic league)")] += float(res[a, b])
        out["layouts"][s]["arrive_by_civic_league_top_15"] = dict(arr.most_common(15))
        out["layouts"][s]["leave_by_civic_league_top_15"] = {k: {"leave": v, "of_residents_today": stays[k]}
                                                               for k, v in dep.most_common(15)}
        out["layouts"][s]["civic_leagues_emptied"] = sorted(k for k, v in dep.items()
                                                            if stays[k] > 200 and v >= 0.98 * stays[k])
        last = J[s]["plus_public_things_parks_until_none_are_short"]
        out["layouts"][s]["from_the_model"] = {
            "pass_off_the_base": last["pass_off_the_base"], "moved": last["moved"], "opened": last["opened"],
            "pocket_parks": last["pocket_parks"], "pocket_park_acres": last["pocket_park_acres"],
            "minutes_rules": J["rules"]["minutes"], "jobs_rule": J["rules"]["jobs"]}
        out["layouts"][s]["schools_and_stations"] = G[s]["stations"]

    # ---- streets
    P, cls, wd = widths()
    cy, cx, ok = square(P[:, 0], P[:, 1], shape_)
    where = {}
    for s in SERVICES:
        inplay = Z[f"{s}_in_play"]
        left = nf & (res > 0) & ~inplay
        tag = np.full(len(P), "other", dtype=object)
        tag[ok & inplay[cy.clip(0, shape_[0] - 1), cx.clip(0, shape_[1] - 1)]] = "in play"
        tag[ok & left[cy.clip(0, shape_[0] - 1), cx.clip(0, shape_[1] - 1)]] = "left"
        where[s] = tag
    km_len = P[:, 4]
    def dist(sel):
        if not sel.any():
            return None
        return {**{k: v for k, v in wpct(wd[sel], km_len[sel]).items()},
                "miles": float(km_len[sel].sum() / 1.609344),
                "share_at_least_28_ft": float(km_len[sel & (wd >= 28)].sum() / km_len[sel].sum()),
                "share_under_20_ft": float(km_len[sel & (wd < 20)].sum() / km_len[sel].sum())}
    def freed(sel):
        return float((np.maximum(wd[sel] - FIRE_FT, 0) * km_len[sel] * FT_KM).sum() / ACRE_FT2)
    loc, thr_ = np.isin(cls, list(LOCAL)), np.isin(cls, list(THROUGH))
    st = {"cut_every_m": STEP_KM * 1000, "cuts": int(len(P)), "fire_code_width_ft": FIRE_FT,
          "local": dist(loc), "arterial_or_collector": dist(thr_),
          "local_freed_beyond_the_fire_lane_acres": freed(loc)}
    for s in SERVICES:
        st[s] = {k: {"local": dist(loc & (where[s] == k)), "freed_acres": freed(loc & (where[s] == k))}
                 for k in ("in play", "left", "other")}
    st["driveways_acres"] = {k: G["todays_buses"][k]["surfaces_acres"]["driveway"] for k in ("in play", "left", "other")}
    st["sidewalks_acres"] = G["norfolk"]["surfaces_acres"]["sidewalk"]
    out["streets"] = st
    json.dump(out, open(os.path.join(OUT, "infill_norfolk_layout.json"), "w"), indent=1)

    # ---- map: people on each 400 m block, today and after (today's buses)
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from matplotlib.colors import ListedColormap, BoundaryNorm
    blk = lambda a: a.reshape(shape_[0] // 4, 4, shape_[1] // 4, 4).sum((1, 3))
    cl = unpack(U["today"]["classes"], np.uint8, shape_)
    CL = {n: i for i, n in enumerate(U["classes"])}
    landsq = nf & (cl != CL["water"])
    nfb = blk(landsq.astype(float)) >= 8                      # a block at least half land
    milb = blk((nf & (cl == CL["military"])).astype(float)) >= 8
    rows, cols = np.nonzero(nfb | (blk(nf.astype(float)) > 0) & (blk(res) > 0))
    r0, r1, c0, c1 = rows.min() - 1, rows.max() + 2, cols.min() - 1, cols.max() + 2
    edges = [0.5, 250, 500, 1000, 2000, 4000, 8000, 1e9]
    ramp = ["#e3ecf6", "#c2d5ea", "#93b4d8", "#5f8dc0", "#3467a3", "#1b4782", "#0d2c58"]
    cmap = ListedColormap(ramp); norm = BoundaryNorm(edges, cmap.N)
    s = "todays_buses"
    fig, axs = plt.subplots(1, 2, figsize=(13, 7.4), dpi=150)
    fig.patch.set_facecolor("#fbfaf7")
    leftb = blk((nf & (res > 0) & ~Z[f"{s}_in_play"]).astype(float)) > 0
    for ax, (title, p) in zip(axs, (("Norfolk today", res), ("After: no car needed, today's buses", lay[s]))):
        ax.set_facecolor("#fbfaf7")
        pb = blk(p * nf)
        land = np.where(nfb, 1.0, np.nan)
        ax.imshow(land[r0:r1, c0:c1], cmap=ListedColormap(["#ece8df"]), interpolation="nearest")
        ax.imshow(np.where(milb, 1.0, np.nan)[r0:r1, c0:c1], cmap=ListedColormap(["#d3d0c9"]), interpolation="nearest")
        if p is not res:
            lb = np.where(leftb & (pb < 0.5), 1.0, np.nan)
            ax.imshow(lb[r0:r1, c0:c1], cmap=ListedColormap(["#cfe0c3"]), interpolation="nearest")
        ax.imshow(np.where(pb >= 0.5, pb, np.nan)[r0:r1, c0:c1], cmap=cmap, norm=norm, interpolation="nearest")
        ax.set_title(title, fontsize=13, loc="left", color="#1f2328")
        ax.set_xticks([]); ax.set_yticks([])
        for sp in ax.spines.values():
            sp.set_visible(False)
    L = out["layouts"]
    axs[0].text(0, -0.06, f"{L['today']['residents_off_the_base']:,.0f} residents off the bases on "
                f"{L['today']['square_miles_lived_on']:.0f} square miles", transform=axs[0].transAxes, fontsize=10, color="#3d434a")
    axs[1].text(0, -0.06, f"The same people on {L[s]['square_miles_lived_on']:.0f} square miles; "
                f"{L[s]['from_the_model']['moved']['people']:,.0f} moved into courtyard buildings on lots",
                transform=axs[1].transAxes, fontsize=10, color="#3d434a")
    import matplotlib.patches as mpatches
    labels = ["1-249", "250-499", "500-999", "1,000-1,999", "2,000-3,999", "4,000-7,999", "8,000 or more"]
    handles = [mpatches.Patch(color=c, label=l) for c, l in zip(ramp, labels)]
    handles.append(mpatches.Patch(color="#cfe0c3", label="block people leave (its future not modelled)"))
    handles.append(mpatches.Patch(color="#d3d0c9", label="military bases (not in the measure)"))
    fig.legend(handles=handles, loc="lower center", ncol=4, frameon=False, fontsize=9.5,
               title="Residents on each 400 m block (the military bases left out)", title_fontsize=10)
    fig.suptitle("Norfolk alone: the same people, closer together, no car needed", x=0.02, ha="left", fontsize=15,
                 color="#1f2328")
    fig.subplots_adjust(left=0.02, right=0.98, top=0.9, bottom=0.17, wspace=0.04)
    fig.savefig(os.path.join(OUT, "infill_norfolk_layout.png"), facecolor=fig.get_facecolor())

    # ---- print
    for name in ("today",) + SERVICES:
        l = L[name]
        print(f"== {name}: {l['residents_off_the_base']:,.0f} on {l['square_miles_lived_on']:.1f} sq mi "
              f"({l['people_a_square_mile_where_they_live']:,.0f}/sq mi); walk people p50 "
              f"{l['people_within_a_15_minute_walk']['p50']:,.0f} (p10 {l['people_within_a_15_minute_walk']['p10']:,.0f}, "
              f"p90 {l['people_within_a_15_minute_walk']['p90']:,.0f}); kinds p50 {l['kinds_of_place_a_walk_keeps_open']['p50']:.0f} "
              f"(p10 {l['kinds_of_place_a_walk_keeps_open']['p10']:.0f}) of {len(kinds)}")
        if name != "today":
            print("   gains:", l["kinds_the_median_resident_gains"])
            print("   still out:", l["kinds_still_out_of_reach_for_the_median_resident"])
            print("   arrive:", {k: round(v) for k, v in list(l["arrive_by_civic_league_top_15"].items())[:10]})
            print("   leave:", {k: (round(v["leave"]), round(v["of_residents_today"])) for k, v in list(l["leave_by_civic_league_top_15"].items())[:12]})
            print("   emptied:", l["civic_leagues_emptied"])
    print("streets:", json.dumps({k: v for k, v in st.items() if k in ("cuts", "local", "arterial_or_collector", "local_freed_beyond_the_fire_lane_acres")}, indent=0)[:1500])
    for s in SERVICES:
        print(s, {k: (round(v["freed_acres"]), round(v["local"]["miles"]) if v["local"] else 0, round(v["local"]["p50"], 1) if v["local"] else None) for k, v in st[s].items()})


if __name__ == "__main__":
    main()
