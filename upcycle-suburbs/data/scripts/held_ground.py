"""Open ground in large parcels at the edge of the built region, without names (2026-12-12).

The actor model counted owners of buildings. This counts the other holding: private parcels of five acres or more in
which the land is worth more than anything built on it. Five acres is the least Virginia's use-value taxation takes
for farm land (Code of Virginia § 58.1-3233). The plan sends no one to this ground and pays nothing for it, so the
only thing it changes there is the chance of a subdivision.

Three cities hold nearly all of it, and each shares something different:
  Virginia Beach  values, owner type, zoning, year built, owner keys
  Chesapeake      values only (no owner field, no zoning, no year built)
  Suffolk         owner type, zoning, owner keys (no values)

"Open" means the land is assessed above the buildings (Virginia Beach, Chesapeake) or the zoning is agricultural,
rural or conservation (Suffolk, which shares no values). Public owners are left out by owner type; in Chesapeake,
which shares no owner, parcels whose centre falls inside a protected area on OpenStreetMap are left out instead.

    python3 scripts/held_ground.py                      # output/held_ground.json
"""
import glob
import json
import os
import sys

import numpy as np
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import owner_positions as OP                                     # noqa: E402
import parcels_region as PRG                                     # noqa: E402
import twin                                                      # noqa: E402

RAW = os.path.join(HERE, "..", "raw", "parcels_region")
WILD = os.path.join(HERE, "..", "raw", "reach", "nature", "hr.json.wild*.v2.raw.json")
OUT = os.path.join(HERE, "..", "output", "held_ground.json")
ACRE = PRG.ACRE
CITIES = {"810": "Virginia Beach", "550": "Chesapeake", "800": "Suffolk"}
RURAL = ("A", "C", "RE", "RR")                                   # Suffolk's agricultural, conservation and rural zones
BANDS = [("5 to 20 acres", 5, 20), ("20 to 100", 20, 100), ("100 to 500", 100, 500), ("500 or more", 500, 1e9)]
SINCE, NEAR_KM = 2000, 0.5                                       # the edge: within half a kilometre of a house built since 2000
# What a city here has paid for the right to develop: Virginia Beach's Agricultural Reserve Program, fiscal year 2025,
# six closings (Agricultural Reserve Program FY25 Annual Report: "an easement value of $4,643,899" on 467.32 acres).
ARP_FY25_VALUE, ARP_FY25_ACRES = 4_643_899.0, 467.32
ARP_TOTAL_ACRES = 11_358.0                                       # the programme's flyer, revised June 2026
# What an acre is worth as a farm: Virginia Tech's Land Use-Value Assessment Program, each city's brochure of estimates
# that "apply to 2027", Table 1 (income approach), average of land classes I to VII, without risk, dollars an acre.
# https://luva.aaec.vt.edu/wp-content/uploads/2026/09/Brochure_<City>_C.pdf
FARM_VALUE = {"Virginia Beach": 2030.0, "Chesapeake": 2520.0, "Suffolk": 2380.0}
BPS = os.path.join(HERE, "..", "raw", "bps")                     # Census Building Permits Survey, county files
BPS_YEARS = range(2019, 2025)
GENERATION = 30


def permits(fips):
    """One-unit homes permitted a year in a city, averaged over BPS_YEARS."""
    import csv
    n = []
    for yr in BPS_YEARS:
        with open(os.path.join(BPS, f"co{yr}a.txt"), encoding="latin-1") as fh:
            for r in csv.reader(fh):
                if len(r) > 7 and r[1].strip() == "51" and r[2].strip() == fips:
                    n.append(float(r[7]))
    return sum(n) / len(n) if n else None


def protected():
    """One outline of the protected areas OpenStreetMap holds for the region (fetched for the Saturday trips)."""
    from shapely.geometry import LineString
    from shapely.ops import polygonize, unary_union
    from shapely.prepared import prep
    polys = []
    for f in sorted(glob.glob(WILD)):
        for e in json.load(open(f)).get("elements", []):
            rs = [e.get("geometry", [])] if e["type"] == "way" else [
                m["geometry"] for m in e.get("members", []) if m.get("type") == "way" and "geometry" in m and m.get("role") != "inner"]
            lines = [LineString([(p["lon"], p["lat"]) for p in r]) for r in rs if len(r) >= 2]
            if lines:
                polys.extend(polygonize(unary_union(lines)))
    return prep(unary_union(polys))


def city(fips, G, K, wild, HOLD):
    from shapely.geometry import Point
    d = PRG.load(fips, G)
    d["fips"], d["ac"] = fips, d.area_m2 / ACRE
    k = K.reindex(pd.MultiIndex.from_arrays([d.fips, d.parcelid]))
    d["owner_key"], d["mail_key"] = k.owner_key.fillna("").to_numpy(), k.mail_key.fillna("").to_numpy()
    d["company"] = d.owner_type.isin(OP.COMPANY)
    has_owner, has_value = bool((d.owner_type != "").any()), bool(d.valued.any())
    big = d.ac >= 5
    if has_owner:
        d["public"] = d.owner_type.isin(("public", "institution"))
    else:
        d["public"] = False
        d.loc[big, "public"] = [wild.contains(Point(x, y)) for x, y in zip(d.lon[big], d.lat[big])]
    if has_value:
        d["open"] = d.valued & (d.land > d.imp)
    else:
        z = d.zoning.str.upper().str.strip()
        d["open"] = z.isin(RURAL) | z.str.startswith("SPLIT A")
    h = d[big & d.open & ~d.public].copy()
    inside = h.ground != "outside"

    def part(x):
        r = {"parcels": int(len(x)), "acres": float(x.ac.sum())}
        if has_value:
            r.update(land_value=float(x.land.sum()), land_value_an_acre=float(x.land.sum() / x.ac.sum()) if x.ac.sum() else None,
                     buildings_value=float(x.imp.sum()))
        return r
    out = {"what_is_shared": {"values": has_value, "owner_type": has_owner, "zoning": bool((d.zoning != "").any()),
                              "year_built": bool((pd.to_numeric(d.yr_built, errors="coerce") > 1600).any())},
           "all_parcels": {"parcels": int(len(d)), "acres": float(d.ac.sum())},
           "public_or_protected_in_parcels_of_five_acres_or_more": {"parcels": int((big & d.public).sum()), "acres": float(d.ac[big & d.public].sum())},
           "open_private_ground": {**part(h), "share_of_all_parcel_acres": float(h.ac.sum() / d.ac.sum())},
           "by_size": {n: part(h[(h.ac >= lo) & (h.ac < hi)]) for n, lo, hi in BANDS},
           "on_the_models_ground": {"outside the model's frame": part(h[~inside]),
                                    **{g: part(h[inside & (h.ground == g)]) for g in ("unchanged", "given back", "new city")}},
           "owners_mail_goes": {m or "not shared": part(h[h.mail == m]) for m in ("here", "city", "region", "virginia", "away", "")}}
    if (d.zoning != "").any():
        z = h.groupby(h.zoning.str.upper().str.strip()).ac.agg(["size", "sum"]).sort_values("sum", ascending=False).head(8)
        out["by_zoning"] = {str(i): {"parcels": int(r["size"]), "acres": float(r["sum"])} for i, r in z.iterrows()}
    if has_owner:
        out["by_owner_type"] = {t: part(h[h.owner_type == t]) for t in ("individual", "trust", "entity", "nonprofit", "bank") if (h.owner_type == t).any()}
        g, _, _ = OP.groups(d)
        d["g"] = g
        h = h.assign(g=d.g.loc[h.index])
        o = h[h.g != ""].groupby("g").agg(acres=("ac", "sum"), parcels=("ac", "size"), company=("company", "max"))
        allp = d[d.g != ""].groupby("g").agg(n=("ac", "size"), built=("imp", lambda s: int((s > 0).sum())) if has_value else ("ac", "size"))
        o = o.join(allp).sort_values("acres", ascending=False)
        cum = o.acres.cumsum() / o.acres.sum()
        out["owners"] = {
            "owners": int(len(o)), "acres_counted": float(o.acres.sum()),
            "share_of_acres_held_by_the_largest": {str(n): float(o.acres.head(n).sum() / o.acres.sum()) for n in (1, 10, 50, 100, 1000) if n <= len(o)},
            "owners_who_hold_half_the_acres": int((cum < 0.5).sum() + 1),
            "owners_with_100_acres_or_more": {"owners": int((o.acres >= 100).sum()), "acres": float(o.acres[o.acres >= 100].sum()),
                                              "of_which_companies": int(o.company[o.acres >= 100].sum())},
            "owners_with_1000_acres_or_more": {"owners": int((o.acres >= 1000).sum()), "acres": float(o.acres[o.acres >= 1000].sum())},
            "median_acres_an_owner": float(o.acres.median()),
            "note": "Grouped by the salted keys of fetch_parcels_region.py: same owner name, or for companies the same mailing address."
                    " A family that holds through several names or trusts counts as several owners."}
        if has_value:
            out["owners"]["owners_with_no_building_anywhere_in_the_city"] = {
                "owners": int((o.built == 0).sum()), "acres": float(o.acres[o.built == 0].sum())}
    if has_owner and (fips, ) in HOLD.index.droplevel(1).unique().map(lambda x: (x, )):
        hk = HOLD.reindex(pd.MultiIndex.from_arrays([h.fips, h.parcelid]))
        h = h.assign(held=hk.held.fillna("").to_numpy(), fam=hk.family_key.fillna("").to_numpy())
        out["how_it_is_held"] = {k: part(h[h.held == k]) for k in ("one name", "couple", "and others", "estate or heirs", "life estate", "trust",
                                                                   "family or farm company", "other company") if (h.held == k).any()}
        tot_ac = float(h.ac.sum())
        for k, v in out["how_it_is_held"].items():
            v["share_of_acres"] = v["acres"] / tot_ac
        # the family as the unit: everyone who shares a surname in this city, with any family or farm company of that name
        h = h.assign(f=np.where(h.fam != "", "f" + h.fam, "g" + h.g))
        F = h[h.g != ""].groupby("f").agg(acres=("ac", "sum"), names=("g", "nunique"), parcels=("ac", "size")).sort_values("acres", ascending=False)
        cumf = F.acres.cumsum() / F.acres.sum()
        out["by_surname"] = {
            "groups": int(len(F)), "groups_that_hold_half_the_acres": int((cumf < 0.5).sum() + 1),
            "share_of_acres_held_by_the_largest": {str(n): float(F.acres.head(n).sum() / F.acres.sum()) for n in (10, 50, 100) if n <= len(F)},
            "groups_with_100_acres_or_more": {"groups": int((F.acres >= 100).sum()), "acres": float(F.acres[F.acres >= 100].sum())},
            "groups_with_1000_acres_or_more": {"groups": int((F.acres >= 1000).sum()), "acres": float(F.acres[F.acres >= 1000].sum())},
            "groups_holding_under_more_than_one_name": {"groups": int((F.names > 1).sum()), "acres": float(F.acres[F.names > 1].sum()),
                                                        "share_of_acres": float(F.acres[F.names > 1].sum() / F.acres.sum()),
                                                        "median_names": float(F.names[F.names > 1].median())},
            "note": "People, trusts and estates who share the first word of the owner name (the surname on these rolls), with any family or"
                    " farm company of that name. Unrelated people who share a surname are joined, so this is the most concentrated the"
                    " ground could be, as the count by name is the least."}
    if has_value:
        lot = d[d.valued & (d.imp > 0) & (d.area_m2 >= PRG.LOT[0]) & (d.area_m2 <= PRG.LOT[1]) & ~d.unit & ~d.public
                & d.owner_type.isin(("individual", "trust", ""))]
        out["house_lots"] = {"lots": int(len(lot)), "acres": float(lot.ac.sum()), "land_value": float(lot.land.sum()),
                             "land_value_an_acre": float(lot.land.sum() / lot.ac.sum()),
                             "times_open_ground_an_acre": float((lot.land.sum() / lot.ac.sum()) / (h.land.sum() / h.ac.sum())),
                             "note": "Built parcels between 150 square metres and two acres, people's or family trusts'. The land under"
                                     " a finished lot includes the streets and pipes that serve it, so the multiple is before those costs."}
        yb = pd.to_numeric(lot.yr_built, errors="coerce")
        if (yb > 1600).any():
            from scipy.spatial import cKDTree
            dec = (yb[(yb >= 1900) & (yb <= 2026)] // 10 * 10).astype(int)
            by = lot.loc[dec.index].groupby(dec).agg(lots=("ac", "size"), acres=("ac", "sum"), land=("land", "sum"))
            out["house_lots"]["by_decade_built"] = {f"{int(i)}s": {"lots": int(r.lots), "acres": float(r.acres), "land_value": float(r.land)}
                                                    for i, r in by.iterrows() if i >= 1940}
            new = lot[(yb >= SINCE) & (yb <= 2026)]
            x0, y0 = twin.to_km(twin.FRAMES["hr"], new.lon.to_numpy(float), new.lat.to_numpy(float))
            x1, y1 = twin.to_km(twin.FRAMES["hr"], h.lon.to_numpy(float), h.lat.to_numpy(float))
            n = cKDTree(np.c_[x0, y0]).query_ball_point(np.c_[x1, y1], r=NEAR_KM, return_length=True)
            e, rest = h[n >= 10], h[n < 10]
            out["at_the_edge"] = {**part(e), "share_of_open_private_acres": float(e.ac.sum() / h.ac.sum()),
                                  "land_value_an_acre_away_from_the_edge": float(rest.land.sum() / rest.ac.sum()),
                                  "times_the_rest": float((e.land.sum() / e.ac.sum()) / (rest.land.sum() / rest.ac.sum())),
                                  "their_land_value_an_acre": float(new.land.sum() / new.ac.sum()),
                                  "house_lots_built_since": SINCE, "their_acres": float(new.ac.sum()), "their_land_value": float(new.land.sum()),
                                  "rule": f"Open ground with ten or more house lots built since {SINCE} within {NEAR_KM} km of its centre."}
    return out


def main():
    G = PRG.grids()
    K = pd.read_csv(os.path.join(RAW, "owner_keys.csv"), dtype=str).fillna("")
    K = K.drop_duplicates(["fips", "parcelid"]).set_index(["fips", "parcelid"])
    wild = protected()
    HOLD = pd.read_csv(os.path.join(RAW, "holdings.csv"), dtype=str).fillna("").drop_duplicates(["fips", "parcelid"]).set_index(["fips", "parcelid"])
    out = {"cities": {name: city(f, G, K, wild, HOLD) for f, name in CITIES.items()}}
    lot_acre = {n: v["house_lots"]["acres"] / v["house_lots"]["lots"] for n, v in out["cities"].items() if "house_lots" in v}
    for f, name in CITIES.items():
        v = out["cities"][name]
        n = permits(f)
        la = lot_acre.get(name, lot_acre.get("Chesapeake"))
        ac = v["open_private_ground"]["acres"]
        v["the_wait"] = {"one_unit_homes_permitted_a_year": n, "years": f"{BPS_YEARS[0]} to {BPS_YEARS[-1]}", "acres_a_house_lot": la,
                         "acres_of_lots_a_year": n * la, "years_to_use_up_the_open_ground": ac / (n * la),
                         "share_reached_in_a_generation": min(1.0, GENERATION * n * la / ac), "a_generation_is_years": GENERATION,
                         "note": "Every permitted house counted as built on open ground, at the city's mean house lot and with no"
                                 " streets, so the wait reads short" + ("" if name in lot_acre else "; Chesapeake's lot, since Suffolk shares no values") + "."}
    c = out["cities"]
    tot = sum(v["open_private_ground"]["acres"] for v in c.values())
    off = sum(v["on_the_models_ground"]["outside the model's frame"]["acres"] for v in c.values())
    out["three_cities"] = {"open_private_acres": tot, "outside_the_models_frame": off, "share_outside": off / tot,
                           "on_the_new_citys_ground": sum(v["on_the_models_ground"]["new city"]["acres"] for v in c.values()),
                           "on_ground_given_back": sum(v["on_the_models_ground"]["given back"]["acres"] for v in c.values())}
    ny, nx, C, t, a, park, marsh = G
    city_km2 = float((a == "new city").sum() * C * C)
    arp = ARP_FY25_VALUE / ARP_FY25_ACRES
    out["three_cities"]["times_the_new_citys_ground"] = tot / (city_km2 * 1e6 / ACRE)
    out["the_new_citys_ground_acres"] = city_km2 * 1e6 / ACRE
    out["what_a_city_here_pays_for_the_right_to_develop"] = {
        "virginia_beach_fy2025_easement_value": ARP_FY25_VALUE, "acres": ARP_FY25_ACRES, "an_acre": arp,
        "acres_enrolled_since_1997": ARP_TOTAL_ACRES,
        "the_same_price_on_all_the_open_private_ground": arp * tot,
        "note": "A yardstick, not an estimate: the programme buys rights in Virginia Beach's rural south, where little may be built"
                " anyway, and pays over 25 years. Ground nearer the edge would ask more."}
    # How much of the open ground's assessed value farming explains, and what the conversion of open ground to house
    # lots pays out in a year, before streets, pipes and the builder's share.
    game = {}
    for name, v in c.items():
        o, w = v["open_private_ground"], v["the_wait"]
        g = {"farm_value_an_acre": FARM_VALUE[name]}
        if "land_value_an_acre" in o:
            g.update(assessed_an_acre=o["land_value_an_acre"], share_farming_explains=FARM_VALUE[name] / o["land_value_an_acre"],
                     assessed_land=o["land_value"], as_farm_land=FARM_VALUE[name] * o["acres"],
                     assessed_above_farm_value=o["land_value"] - FARM_VALUE[name] * o["acres"],
                     paid_out_a_year_before_costs=w["acres_of_lots_a_year"] * (v["house_lots"]["land_value_an_acre"] - o["land_value_an_acre"]))
        game[name] = g
    A = json.load(open(os.path.join(HERE, "..", "output", "actors_five.json")))
    build = A["step_1_played"]["lease_to_builders"]
    out["the_land_game_and_the_city"] = {
        "cities": game,
        "assessed_above_farm_value_two_cities": sum(g.get("assessed_above_farm_value", 0.0) for g in game.values()),
        "paid_out_a_year_before_costs_two_cities": sum(g.get("paid_out_a_year_before_costs", 0.0) for g in game.values()),
        "the_plans_building_a_year": build,
        "note": "Two cities share values (Virginia Beach, Chesapeake). Assessed above farm value is the part of the open ground's assessed"
                " land value that farming does not explain; some of it is house sites and amenity, and where a parcel is taxed on use"
                " the roll may already show less than the market. The yearly figure is acres of house lots a year times the gap"
                " between a lot's acre and open ground's."}
    reached = sum(v["the_wait"]["share_reached_in_a_generation"] * v["open_private_ground"]["acres"] for v in c.values())
    edge = c["Virginia Beach"]["at_the_edge"]
    premium = edge["land_value_an_acre"] - edge["land_value_an_acre_away_from_the_edge"]
    out["a_generation_of_building"] = {
        "acres_reached": reached, "share_of_the_open_private_ground": reached / tot, "years": GENERATION,
        "virginia_beachs_edge_premium_an_acre": premium,
        "at_virginia_beachs_two_prices": reached * premium + (tot - reached) * arp,
        "note": "The acres a generation's house building would reach, priced at what Virginia Beach's assessor adds at the edge, and"
                " the rest at what its programme paid in fiscal year 2025. Two Virginia Beach prices stretched over three cities:"
                " a yardstick for the order of size."}
    out["a_couple_can_pass_untaxed"] = {
        "basic_exclusion_amount_2026": 15e6, "acres_at_assessed_value": {n: 2 * 15e6 / v["open_private_ground"]["land_value_an_acre"]
                                                                       for n, v in c.items() if "land_value_an_acre" in v["open_private_ground"]}}
    out["note"] = ("Open private ground: parcels of five acres or more, not public, where the land is assessed above the buildings"
                   " (Suffolk: rural zoning, since it shares no values). Assessed values may be use values where the land is in a"
                   " city's use-value programme, so the land value an acre here can sit below the market's.")
    json.dump(out, open(OUT, "w"), indent=1)
    for name, v in c.items():
        o = v["open_private_ground"]
        print(f"== {name}: open private ground {o['parcels']:,} parcels, {o['acres']:,.0f} acres ({o['share_of_all_parcel_acres']:.1%} of parcel acres)"
              + (f", ${o['land_value'] / 1e6:,.0f}M land, ${o['land_value_an_acre']:,.0f} an acre" if "land_value" in o else "")
              + f" | public/protected set aside: {v['public_or_protected_in_parcels_of_five_acres_or_more']['acres']:,.0f} acres")
        print("   size:", {k: (x["parcels"], round(x["acres"])) for k, x in v["by_size"].items()})
        print("   model's ground:", {k: round(x["acres"]) for k, x in v["on_the_models_ground"].items()})
        print("   mail:", {k: round(x["acres"]) for k, x in v["owners_mail_goes"].items()})
        if "by_zoning" in v: print("   zoning:", {k: round(x["acres"]) for k, x in v["by_zoning"].items()})
        if "by_owner_type" in v: print("   owner type:", {k: (x["parcels"], round(x["acres"])) for k, x in v["by_owner_type"].items()})
        if "owners" in v: print("   owners:", {k: x for k, x in v["owners"].items() if k != "note"})
        if "house_lots" in v:
            hl = v["house_lots"]; print(f"   house lots: {hl['lots']:,} on {hl['acres']:,.0f} acres, ${hl['land_value_an_acre']:,.0f} an acre = {hl['times_open_ground_an_acre']:.1f}x open ground")
            if "by_decade_built" in hl: print("   by decade:", {k: (x["lots"], round(x["acres"]), round(x["land_value"] / 1e9, 2)) for k, x in hl["by_decade_built"].items()})
        if "how_it_is_held" in v: print("   how held:", {k: (x["parcels"], round(x["acres"]), round(x["share_of_acres"], 3)) for k, x in v["how_it_is_held"].items()})
        if "by_surname" in v: print("   by surname:", {k: x for k, x in v["by_surname"].items() if k != "note"})
        print("   the wait:", {k: (round(x, 3) if isinstance(x, float) else x) for k, x in v["the_wait"].items() if k != "note"})
        if "at_the_edge" in v: print("   at the edge:", {k: (round(x) if isinstance(x, float) and x > 2 else x) for k, x in v["at_the_edge"].items() if k != "rule"})
    print("three cities:", {k: (round(x, 3) if x < 2 else round(x, 1)) for k, x in out["three_cities"].items()}, "| new city acres", round(out["the_new_citys_ground_acres"]))
    L = out["the_land_game_and_the_city"]
    print("land game:", {n: {k: (round(x, 3) if x < 2 else round(x)) for k, x in g.items()} for n, g in L["cities"].items()})
    print("  above farm value $B", round(L["assessed_above_farm_value_two_cities"] / 1e9, 3), "| paid out a year $M", round(L["paid_out_a_year_before_costs_two_cities"] / 1e6, 1), "| plan's building:", L["the_plans_building_a_year"])
    print("a generation:", {k: (round(x, 3) if isinstance(x, float) and x < 2 else (round(x) if isinstance(x, float) else x)) for k, x in out["a_generation_of_building"].items() if k != "note"})
    print("untaxed:", out["a_couple_can_pass_untaxed"])
    print("the right to develop:", {k: (round(x) if isinstance(x, float) else x) for k, x in out["what_a_city_here_pays_for_the_right_to_develop"].items() if k != "note"})


if __name__ == "__main__":
    main()
