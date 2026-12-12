"""Landholders by where they sit on the plan's ground, without names (2026-12-12).

Jason, on matching a short list of named companies against the owner records: "Use these as examples to build the
model not as ground truth". The named matching was done privately and nothing of it is here. What it showed is that
companies differ by position: some hold the new city's ground, some hold ground the plan gives back, some hold both,
and some hold almost nothing and build on other people's lots. This script measures those positions across every
owner in the cities that share an owner field (Virginia Beach, Norfolk, Newport News, Portsmouth; Suffolk shares
owners and no values), and counts how many owners' yeses the new city's ground takes.

Owners are grouped by fetch_parcels_region.py's salted keys: parcels are held together if they carry the same owner
name or, for company-type owners, if the owner's mail goes to the same address (a company often holds each building
through its own LLC). An address that many unrelated companies use (an agent's or a manager's) links nothing.
Norfolk shares no mailing address, so its companies are grouped by name alone and read smaller than they are.

    python3 scripts/fetch_parcels_region.py owners      # raw/parcels_region/owner_keys.csv (no names)
    python3 scripts/owner_positions.py                  # output/owner_positions.json
"""
import json
import os
import sys

import numpy as np
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import parcels_region as PRG                                     # noqa: E402
import twin                                                      # noqa: E402

RAW = os.path.join(HERE, "..", "raw", "parcels_region")
OUT = os.path.join(HERE, "..", "output", "owner_positions.json")
CITIES = ("810", "710", "700", "740")                            # owner and values both shared
COMPANY = ("entity", "sfr_operator", "bank")
PEOPLE = ("individual", "trust")
SHARED_PARCELS, SHARED_NAMES = 400, 80                           # past either, an address is an agent's and links nothing


def frame():
    G = PRG.grids()
    K = pd.read_csv(os.path.join(RAW, "owner_keys.csv"), dtype=str).fillna("")
    K = K.drop_duplicates(["fips", "parcelid"]).set_index(["fips", "parcelid"])
    out = []
    for f in CITIES:
        d = PRG.load(f, G)
        d["fips"] = f
        k = K.reindex(pd.MultiIndex.from_arrays([d.fips, d.parcelid]))
        d["owner_key"] = k.owner_key.fillna("").to_numpy()
        d["mail_key"] = k.mail_key.fillna("").to_numpy()
        out.append(d)
    d = pd.concat(out, ignore_index=True)
    d["company"] = d.owner_type.isin(COMPANY)
    return d


def groups(d):
    """Union the owner-name key with the mailing-address key, for company-type owners, unless the address is shared."""
    c = d[d.company & (d.mail_key != "")]
    per = c.groupby("mail_key").agg(parcels=("parcelid", "size"), names=("owner_key", "nunique"))
    ok = set(per.index[(per.parcels <= SHARED_PARCELS) & (per.names <= SHARED_NAMES)])
    parent = {}

    def find(x):
        while parent.setdefault(x, x) != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x
    for o, m in zip(c.owner_key, c.mail_key):
        if m in ok and o:
            a, b = find("o" + o), find("m" + m)
            if a != b:
                parent[a] = b
    gid = np.where(d.owner_key != "", ["o" + o for o in d.owner_key], "")
    comp = d.company.to_numpy()
    return np.array([find(g) if (g and c_) else g for g, c_ in zip(gid, comp)], dtype=object), len(ok), int((~per.index.isin(ok)).sum())


def main():
    A = json.load(open(os.path.join(HERE, "..", "output", "actors_five.json")))
    up = A["new_city_ground"]["worth_to_its_owners_if_the_plan_is_believed"]["times_todays"] - 1      # the rise, per dollar of land
    down = 1 - A["a_rented_home_on_ground_given_back"]["per_dollar_of_todays_value"]["to_its_owner_if_the_plan_is_believed_and_there_is_no_swap"]
    down_swap = 1 - A["a_rented_home_on_ground_given_back"]["per_dollar_of_todays_value"]["to_its_owner_under_the_models_swap"]
    d = frame()
    d["g"], linked_addresses, shared_addresses = groups(d)
    d = d[d.g != ""].copy()
    d["nc"] = np.where(d.ground == "new city", d.land, 0.0)
    d["gb"] = np.where(d.ground == "given back", d.tot, 0.0)
    d["gb_homes"] = np.where((d.ground == "given back") & (d.today == "homes"), d.tot, 0.0)
    d["other"] = np.where(d.ground.isin(["unchanged", "outside"]), d.tot, 0.0)
    d["bare"] = (d.imp <= 0) & (d.tot > 0)
    d["away"] = d.mail == "away"
    xk, yk = twin.to_km(twin.FRAMES["hr"], d.lon.to_numpy(float), d.lat.to_numpy(float))
    d["sq"] = [f"{int(np.floor(a))}_{int(np.floor(b))}" for a, b in zip(np.nan_to_num(xk), np.nan_to_num(yk))]   # a 1 km square

    def table(e):
        g = e.groupby("g").agg(parcels=("parcelid", "size"), nc=("nc", "sum"), gb=("gb", "sum"), gb_homes=("gb_homes", "sum"),
                               other=("other", "sum"), tot=("tot", "sum"), bare=("bare", "mean"), names=("owner_key", "nunique"))
        g["position"] = np.select([(g.nc > 0) & (g.gb > 0), g.nc > 0, g.gb > 0], ["both", "new city only", "given back only"], "neither")
        return g

    def by_position(g):
        return {p: {"owners": int(len(x)), "parcels": int(x.parcels.sum()), "land_on_the_new_citys_ground": float(x.nc.sum()),
                    "value_on_ground_given_back": float(x.gb.sum()), "of_which_on_homes_ground": float(x.gb_homes.sum()),
                    "value_elsewhere": float(x.other.sum())}
                for p, x in ((p, g[g.position == p]) for p in ("new city only", "both", "given back only", "neither"))}

    def top(col, g):
        v = np.sort(g[col].to_numpy())[::-1]
        s = v.sum()
        return {str(k): float(v[:k].sum() / s) for k in (1, 10, 100, 1000)} if s else {}

    def needed(g, col):                                        # the fewest owners that together hold this much of it
        v = np.sort(g[col].to_numpy())[::-1]
        v = v[v > 0]
        c = np.cumsum(v) / v.sum()
        return {"owners_with_any": int(len(v)), **{f"owners_for_{int(q * 100)}_percent": int(np.searchsorted(c, q) + 1) for q in (.5, .75, .9, .95, .99)}}

    co = table(d[d.company])
    pe = table(d[d.owner_type.isin(PEOPLE)])
    al = table(d)
    co["net_believed"] = up * co.nc - down * co.gb
    co["net_swap"] = up * co.nc - down_swap * co.gb
    both = co[co.position == "both"]
    sizes = [("$100M or more", 1e8, np.inf), ("$10M to $100M", 1e7, 1e8), ("$1M to $10M", 1e6, 1e7), ("under $1M", 0, 1e6)]
    lots = co[(co.bare >= 0.8) & (co.parcels >= 5)]
    cd = d[d.company]
    hasmail = cd[cd.mail != ""]
    out = {
        "what": __doc__.split("\n")[0],
        "cities": [PRG.CITY[f] for f in CITIES],
        "grouping": {"addresses_that_link": linked_addresses, "shared_addresses_that_link_nothing": shared_addresses,
                     "company_parcels": int(len(cd)), "company_owner_names": int(cd.owner_key.nunique()), "company_groups": int(len(co)),
                     "note": "Norfolk shares no mailing address: its companies are grouped by name alone."},
        "factors": {"the_rise_per_dollar_of_new_city_land_if_the_plan_is_believed": up,
                    "the_fall_per_dollar_on_ground_given_back_believed_no_swap": down, "under_the_models_swap": down_swap},
        "companies_by_position": by_position(co),
        "companies_on_both": {
            "owners": int(len(both)), "their_land_on_the_new_citys_ground": float(both.nc.sum()),
            "their_value_on_ground_given_back": float(both.gb.sum()),
            "share_of_company_value_on_ground_given_back": float(both.gb.sum() / co.gb.sum()),
            "share_of_company_land_on_the_new_citys_ground": float(both.nc.sum() / co.nc.sum()),
            "whose_rise_covers_their_fall_with_no_swap": int((both.net_believed >= 0).sum()),
            "whose_rise_covers_their_fall_under_the_swap": int((both.net_swap >= 0).sum())},
        "companies_net_if_the_plan_is_believed_and_there_is_no_swap": {
            "gainers": int((co.net_believed > 0).sum()), "their_gain": float(co.net_believed[co.net_believed > 0].sum()),
            "losers": int((co.net_believed < 0).sum()), "their_loss": float(-co.net_believed[co.net_believed < 0].sum()),
            "share_of_company_value_on_ground_given_back_held_by_gainers": float(co.gb[co.net_believed > 0].sum() / co.gb.sum())},
        "companies_by_size": {name: dict(by_position(co[(co.tot >= lo) & (co.tot < hi)]), owners=int(((co.tot >= lo) & (co.tot < hi)).sum()))
                              for name, lo, hi in sizes},
        "companies_holding_lots_not_buildings": {
            "owners": int(len(lots)), "parcels": int(lots.parcels.sum()), "land_on_the_new_citys_ground": float(lots.nc.sum()),
            "value_on_ground_given_back": float(lots.gb.sum()), "value_elsewhere": float(lots.other.sum()),
            "note": "Five or more parcels, four fifths of them with no building."},
        "company_concentration": {"of_company_land_on_the_new_citys_ground": top("nc", co),
                                  "of_company_value_on_ground_given_back": top("gb", co)},
        "company_owners_whose_mail_goes_out_of_state": {
            "share_of_company_land_on_the_new_citys_ground": float(hasmail.nc[hasmail.away].sum() / hasmail.nc.sum()),
            "share_of_company_value_on_ground_given_back": float(hasmail.gb[hasmail.away].sum() / hasmail.gb.sum()),
            "note": "Cities that share a mailing address only (not Norfolk)."},
        "people_by_position": by_position(pe),
        "the_yeses_the_new_citys_ground_takes": {
            "all_owners": needed(al, "nc"), "companies": needed(co, "nc"), "individuals_and_family_trusts": needed(pe, "nc"),
            "land_value_counted": float(al.nc.sum()),
            "note": "The fewest owners who together hold that share of the new city's land value in these four cities."
                    " Public bodies count as owners here."},
        "the_swaps_on_ground_given_back": {"all_owners": needed(al, "gb"), "companies": needed(co, "gb"),
                                           "individuals_and_family_trusts": needed(pe, "gb"), "value_counted": float(al.gb.sum())},
    }
    # Portfolios: how many parcels a private owner holds, across how many places and cities, and how much of the homes
    # ground given back belongs to owners who do not live on it.
    P = d.groupby("g").agg(parcels=("parcelid", "size"), cities=("fips", "nunique"), squares=("sq", "nunique"), nc=("nc", "sum"),
                           gb=("gb", "sum"), gb_homes=("gb_homes", "sum"), tot=("tot", "sum"), company=("company", "max"),
                           public=("owner_type", lambda x: (x == "public").all()))
    P = P[~P.public]
    bands = [("one parcel", 1, 1), ("2 to 9", 2, 9), ("10 to 99", 10, 99), ("100 or more", 100, 10 ** 9)]
    def band(x):
        return {"owners": int(len(x)), "parcels": int(x.parcels.sum()), "value_on_ground_given_back": float(x.gb.sum()),
                "share_of_it": float(x.gb.sum() / P.gb.sum()), "land_on_the_new_citys_ground": float(x.nc.sum()),
                "share_of_that": float(x.nc.sum() / P.nc.sum()), "of_which_companies": int(x.company.sum()),
                "median_one_km_squares_they_sit_in": float(x.squares.median()) if len(x) else None,
                "in_more_than_one_city": int((x.cities > 1).sum())}
    hm = d[(d.mail != "") & (d.gb_homes > 0) & (d.owner_type != "public")]
    out["portfolios"] = {
        "private_owners_by_parcels_held": {name: band(P[(P.parcels >= lo) & (P.parcels <= hi)]) for name, lo, hi in bands},
        "owners_in_more_than_one_city": {"owners": int((P.cities > 1).sum()), "value": float(P.tot[P.cities > 1].sum()),
                                         "share_of_private_value": float(P.tot[P.cities > 1].sum() / P.tot.sum())},
        "homes_ground_given_back_whose_owner_gets_mail_elsewhere": {
            "share_of_value": float(hm.gb_homes[hm.mail != "here"].sum() / hm.gb_homes.sum()),
            "value": float(hm.gb_homes[hm.mail != "here"].sum()), "of_value_with_a_mailing_address": float(hm.gb_homes.sum()),
            "note": "Cities that share a mailing address (not Norfolk). An owner whose mail goes elsewhere does not live there"
                    " and can swap without moving house."},
        "note": "Public owners left out. A square is one kilometre on a side.",
    }
    # By place: if a swap were offered to a whole place at once, who holds it? Homes ground given back, private owners,
    # cities that share a mailing address. "Lives there" means the owner's mail goes to the parcel.
    big = set(P.index[P.parcels >= 10])
    hm = hm.assign(lives=hm.mail == "here", ten=hm.g.isin(big))
    def by_place(size_km, least_owners=10):
        cell = [f"{int(np.floor(a / size_km))}_{int(np.floor(b / size_km))}" for a, b in zip(np.nan_to_num(xk), np.nan_to_num(yk))]
        e = hm.assign(cell=pd.Series(cell, index=d.index).loc[hm.index].to_numpy())
        o = e.groupby(["cell", "g"]).agg(v=("gb_homes", "sum"), lives=("lives", "max"), ten=("ten", "max")).reset_index()
        c = o.groupby("cell").agg(owners=("g", "size"), v=("v", "sum"), top=("v", "max")).join(
            o[o.lives].groupby("cell").agg(v_lives=("v", "sum"), n_lives=("g", "size"))).join(
            o[o.ten].groupby("cell").agg(v_ten=("v", "sum"), n_ten=("g", "size"))).fillna(0.0)
        few = c[c.owners < least_owners]
        few = {"places": int(len(few)), "value": float(few.v.sum()), "share_of_all_value": float(few.v.sum() / c.v.sum()),
               "share_of_it_held_by_owners_who_live_there": float(few.v_lives.sum() / few.v.sum()) if few.v.sum() else None,
               "share_of_it_held_by_owners_of_ten_or_more": float(few.v_ten.sum() / few.v.sum()) if few.v.sum() else None}
        c = c[c.owners >= least_owners]
        rs, ro, ts, tp = c.v_lives / c.v, c.n_lives / c.owners, c.v_ten / c.v, c.top / c.v
        share = lambda m: {"places": int(m.sum()), "share_of_places": float(m.mean()), "share_of_value": float(c.v[m].sum() / c.v.sum())}
        return {"places": int(len(c)), "owners": int(c.owners.sum()), "value": float(c.v.sum()),
                "median_owners_in_a_place": float(c.owners.median()),
                "median_share_of_value_held_by_owners_who_live_there": float(rs.median()),
                "median_share_of_owners_who_live_there": float(ro.median()),
                "median_share_held_by_the_largest_single_owner": float(tp.median()),
                "owners_who_live_there_hold_at_least": {f"{int(q * 100)}%": share(rs >= q) for q in (0.5, 2 / 3, 0.75, 0.9)},
                "owners_who_live_there_are_at_least": {f"{int(q * 100)}% of the owners": share(ro >= q) for q in (0.5, 2 / 3, 0.75, 0.9)},
                "owners_of_ten_or_more_parcels_hold_more_than": {f"{int(q * 100)}%": share(ts > q) for q in (0.1, 0.25, 1 / 3, 0.5)},
                "the_largest_single_owner_holds_more_than": {f"{int(q * 100)}%": share(tp > q) for q in (0.1, 0.25, 1 / 3, 0.5)},
                "places_with_no_owner_of_ten_or_more": share(c.v_ten == 0),
                "left_out_places_with_fewer_than_ten_owners": few}
    out["by_place"] = {"one_km_squares": by_place(1.0), "quarter_km_squares": by_place(0.25),
                       "note": "Homes ground given back; private owners; Virginia Beach, Newport News and Portsmouth (a mailing address is"
                               " needed to tell who lives there). Places with fewer than ten owners are left out. An owner counts once"
                               " in each place, however many parcels they hold there."}
    json.dump(out, open(OUT, "w"), indent=1)
    B = lambda v: f"${v / 1e9:,.2f}B"
    for k, v in out["by_place"].items():
        if isinstance(v, dict):
            print("by place,", k, {x: (round(y, 3) if isinstance(y, float) and y < 2 else y) for x, y in v.items() if not isinstance(y, dict)})
            print("     left out:", v["left_out_places_with_fewer_than_ten_owners"])
            for x, y in v.items():
                if isinstance(y, dict) and x != "left_out_places_with_fewer_than_ten_owners": print("    ", x, {q: ((z["places"], round(z["share_of_places"], 3), round(z["share_of_value"], 3)) if isinstance(z, dict) else round(z, 3)) for q, z in y.items()})
    for name, v in out["portfolios"]["private_owners_by_parcels_held"].items():
        print(f"  holds {name}: {v['owners']:,} owners ({v['of_which_companies']:,} companies), {v['parcels']:,} parcels | given back {B(v['value_on_ground_given_back'])} ({v['share_of_it']:.1%}) | new-city land {B(v['land_on_the_new_citys_ground'])} ({v['share_of_that']:.1%}) | median squares {v['median_one_km_squares_they_sit_in']} | in 2+ cities {v['in_more_than_one_city']:,}")
    print("  in more than one city:", out["portfolios"]["owners_in_more_than_one_city"], "| absentee on homes ground given back:", {k: v for k, v in out["portfolios"]["homes_ground_given_back_whose_owner_gets_mail_elsewhere"].items() if k != "note"})
    print("grouping:", out["grouping"])
    for p, v in out["companies_by_position"].items():
        print(f"  companies {p}: {v['owners']:,} owners, {v['parcels']:,} parcels | new-city land {B(v['land_on_the_new_citys_ground'])} | given back {B(v['value_on_ground_given_back'])} (homes ground {B(v['of_which_on_homes_ground'])}) | elsewhere {B(v['value_elsewhere'])}")
    print("  on both:", {k: (round(v, 3) if isinstance(v, float) and v < 1 else (B(v) if isinstance(v, float) else v)) for k, v in out["companies_on_both"].items()})
    n = out["companies_net_if_the_plan_is_believed_and_there_is_no_swap"]
    print(f"  net, believed, no swap: {n['gainers']:,} gain {B(n['their_gain'])}; {n['losers']:,} lose {B(n['their_loss'])}; gainers hold {n['share_of_company_value_on_ground_given_back_held_by_gainers']:.1%} of company value given back")
    for name, v in out["companies_by_size"].items():
        print(f"  {name}: {v['owners']:,} owners |", {p: (x["owners"], B(x["land_on_the_new_citys_ground"]), B(x["value_on_ground_given_back"])) for p, x in v.items() if isinstance(x, dict)})
    print("  lots:", {k: (B(v) if isinstance(v, float) else v) for k, v in out["companies_holding_lots_not_buildings"].items() if k != "note"})
    print("  concentration:", out["company_concentration"])
    print("  out of state:", {k: round(v, 3) for k, v in out["company_owners_whose_mail_goes_out_of_state"].items() if k != "note"})
    for p, v in out["people_by_position"].items():
        print(f"  people {p}: {v['owners']:,} owners | new-city land {B(v['land_on_the_new_citys_ground'])} | given back {B(v['value_on_ground_given_back'])}")
    print("  yeses, new city's ground:", out["the_yeses_the_new_citys_ground_takes"])
    print("  swaps, ground given back:", out["the_swaps_on_ground_given_back"])


if __name__ == "__main__":
    main()
