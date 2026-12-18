"""A housing trust for Ghent: what it costs to take Ghent's rented homes into trust, and what its renters would pay.

Jason, 12-14: "Holy crap we might have backed into my oldest plan for ghent; a housing trust. ... Let's run the
numbers". After ghent_rent.py found that in a market a greener, car-free Ghent's existing rents would rise, and that the
501 renting households with no car would pay the rise and save nothing.

  the stock   every account on the assessor's roll whose parcel lies in Ghent's two civic leagues, sorted four ways:
              apartment buildings (classes 401-407), buildings of 2 to 4 homes (520, 530, 540), condo and co-op units
              (550-558) and houses and townhomes (511-514). Apartment homes are counted as fetch_flows.py counts them:
              the class's least (5, 12 or 49) or the building's area at 1,000 sq ft a home, whichever is more. Owners
              are reduced to a type (owners.csv); no name is read.
  prices      each kind's median ratio of sale price to assessed value, for sales recorded since 1 January 2024
              (the roll's last transfer, over $20,000). Apartments sell well above assessment; few sold.
  renters     the American Community Survey's renting households and median gross rent for Ghent (ghent_rent.py).
              Homes in buildings of 2 or more are taken as rented; the rest of Ghent's renters rent a condo, townhome
              or house, priced at the median of those.
  the trust   buys at today's market price, first come, with bonds paid off level in real terms over 30 years, at
              the public's rate or the Aaa price (the money model's rates). Running costs are the money model's 40% of
              today's rent. Rent at cost is debt plus running costs; once the bonds are repaid it is running costs.
              The market's rent is today's, and today's raised by what the studies found near green, car-free streets
              (ghent_rent.py), held in real terms. Everything is in today's dollars.
"""
import collections, csv, json, os, statistics, sys

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.dirname(HERE)
RAW, OUT = os.path.join(DATA, "raw"), os.path.join(DATA, "output")
sys.path.insert(0, HERE)
import car_cost as CC
import ghent_buses as GB  # noqa: E402
import infill_norfolk_books as IB  # noqa: E402
from shapely.geometry import shape  # noqa: E402
from shapely.prepared import prep  # noqa: E402

KINDS = {"apartments": ("401", "402", "403", "404", "405", "406", "407"),
         "two_to_four": ("520", "530", "540"),
         "condo_and_coop": ("550", "551", "552", "553", "554", "555", "558"),
         "houses_and_townhomes": ("511", "512", "513", "514")}
LABEL = {"apartments": "Apartment buildings (5 or more homes)", "two_to_four": "Buildings of 2 to 4 homes",
         "condo_and_coop": "Condo and co-op units", "houses_and_townhomes": "Houses and townhomes"}
APT_LEAST = {"401": 5, "402": 5, "403": 12, "404": 12}                   # fetch_flows.py; 49 for the rest
SMALL = {"520": 2, "530": 3, "540": 4}
SALES_SINCE, SALE_FLOOR = "2024-01-01", 20_000
TAX = 1.23 / 100                                                            # Norfolk, FY2026 (infill_norfolk_money.py)
TERM = 27.5                                                                 # the trustee term (README, 12-09)
RUNNING_SHARE = 0.40                                                       # the money model's running costs
BOND_YEARS = 30


def kind_of(cls):
    for k, codes in KINDS.items():
        if cls[:3] in codes:
            return k
    return None


def main():
    _, poly = GB.ghent_blocks()
    P = prep(poly)
    inside = {f["properties"]["GPIN"] for f in json.load(open(os.path.join(RAW, "parcels.geojson")))["features"]
              if f["geometry"] and P.contains(shape(f["geometry"]).representative_point())}
    own = {r["lrsn"]: r["owner_type"] for r in csv.DictReader(open(os.path.join(RAW, "flows", "owners.csv"), newline=""))}
    rent = json.load(open(os.path.join(OUT, f"ghent_rent{GB.AREA_TAG}.json")))
    M = json.load(open(os.path.join(OUT, "infill_norfolk_money.json")))
    h = M["todays_buses"]["the_same_home_held_in_common"]["running_costs_as_the_new_homes_share"]
    rates = {k: v["real_rate"] for k, v in h.items() if isinstance(v, dict)}
    car = CC.rate("renting")                                   # a renting household's car a year (car_cost.py)

    # ---- the stock
    acc = collections.defaultdict(lambda: {"accounts": 0, "homes": 0.0, "assessed": 0.0, "land": 0.0,
                                           "owners": collections.Counter(), "unit_values": [], "ratios": []})
    apt_area = collections.defaultdict(float)
    apt_code, apt_val, apt_land, apt_own = {}, collections.defaultdict(float), collections.defaultdict(float), {}
    for r in csv.DictReader(open(os.path.join(RAW, "assessments.csv"), newline="")):
        if r["gpin"] not in inside:
            continue
        k = kind_of(r["property_class_description"])
        if not k:
            continue
        try:
            v, land = float(r["current_total_value"] or 0), float(r["current_land_value"] or 0)
            c = float(r["consideration"] or 0)
        except ValueError:
            continue
        a = acc[k]
        a["accounts"] += 1; a["assessed"] += v; a["land"] += land
        if r["transfer_date"][:10] >= SALES_SINCE and c > SALE_FLOOR and v > 0:
            a["ratios"].append(c / v)
        code = r["property_class_description"][:3]
        if k == "apartments":
            lr = r["lrsn"]
            apt_area[lr] += float(r["commercial_building_area"] or 0) + float(r["residential_finished_living"] or 0)
            apt_code[lr] = code; apt_val[lr] += v; apt_land[lr] += land; apt_own[lr] = own.get(lr, "unknown")
            continue
        n = SMALL.get(code, 1)
        a["homes"] += n
        a["owners"][own.get(r["lrsn"], "unknown")] += n
        if k in ("condo_and_coop", "houses_and_townhomes") and v > 0:
            a["unit_values"].append(v)
    for lr, area in apt_area.items():
        n = max(APT_LEAST.get(apt_code[lr], 49), round(area / 1000))
        acc["apartments"]["homes"] += n
        acc["apartments"]["owners"][apt_own[lr]] += n

    stock = {}
    for k, a in acc.items():
        ratio = statistics.median(a["ratios"]) if a["ratios"] else 1.0
        stock[k] = {"label": LABEL[k], "accounts": a["accounts"], "homes": a["homes"], "assessed": a["assessed"],
                    "assessed_land": a["land"], "sales_since_2024": len(a["ratios"]),
                    "sale_to_assessed_median": ratio,
                    "sale_to_assessed_quartiles": statistics.quantiles(a["ratios"], n=4) if len(a["ratios"]) > 3 else None,
                    "market_value": a["assessed"] * ratio,
                    "market_value_a_home": a["assessed"] * ratio / a["homes"] if a["homes"] else None,
                    "owner_types_share_of_homes": {t: n / a["homes"] for t, n in a["owners"].most_common()},
                    "median_market_value_a_unit": statistics.median(a["unit_values"]) * ratio if a["unit_values"] else None}

    # ---- the rented homes
    g = rent["ghent_today"]
    renters, rent_m, nocar = g["renting_households"], g["median_gross_rent_a_month"], g["renting_households_with_no_car"]
    mf = stock["apartments"]["homes"] + stock["two_to_four"]["homes"]
    scattered = max(0.0, renters - mf)
    cv = [x * stock["condo_and_coop"]["sale_to_assessed_median"] for x in acc["condo_and_coop"]["unit_values"]] + \
         [x * stock["houses_and_townhomes"]["sale_to_assessed_median"] for x in acc["houses_and_townhomes"]["unit_values"]]
    single = statistics.median(cv)
    rented = {"apartments": {"homes": stock["apartments"]["homes"], "price": stock["apartments"]["market_value"]},
              "two_to_four": {"homes": stock["two_to_four"]["homes"], "price": stock["two_to_four"]["market_value"]},
              "scattered_condos_townhomes_and_houses": {"homes": scattered, "price": scattered * single}}
    running = RUNNING_SHARE * rent_m * 12                                  # a home, a year
    core = {k: rented[k] for k in ("apartments", "two_to_four")}            # the buildings of two homes or more
    groups = {"the buildings of two or more homes": core, "every rented home": rented}

    def at_cost(price_, homes_, r):
        debt = price_ * IB.pay(r, BOND_YEARS) / homes_
        return {"a_year": debt + running, "a_month": (debt + running) / 12, "debt_a_home_a_year": debt,
                "against_todays_rent_a_month": (debt + running) / 12 - rent_m,
                "against_todays_rent_share": (debt + running) / (rent_m * 12) - 1}

    rises = {"no change": 0.0, "the Poblenou superblock": 0.0718, "Barcelona's green axes within 100 m": 0.0845,
             "Barcelona's green axes within 50 m": 0.1514}
    out = {}
    for gname, grp in groups.items():
        homes = sum(x["homes"] for x in grp.values()); price = sum(x["price"] for x in grp.values())
        roll = homes * rent_m * 12
        o = {"homes": homes, "price_at_market": price, "price_a_home": price / homes, "rent_roll_a_year": roll,
             "gross_yield_on_market_price": roll / price, "net_yield_on_market_price": roll * (1 - RUNNING_SHARE) / price,
             "against_norfolks_five_year_general_capital_plan": price / IB.CIP_FIVE_YEARS["General Fund"],
             "while_the_bonds_run": {}, "by_kind": {}}
        for k, r in rates.items():
            t = at_cost(price, homes, r); t["payments_a_year"] = price * IB.pay(r, BOND_YEARS)
            o["while_the_bonds_run"][k] = t
            o["by_kind"][k] = {kk: at_cost(x["price"], x["homes"], r) for kk, x in grp.items() if x["homes"]}
        o["once_the_bonds_are_repaid"] = {"a_month": running / 12, "against_todays_rent_share": running / (rent_m * 12) - 1}
        # or the trust keeps charging today's rent once repaid and buys more homes with the difference (ours)
        surplus = (rent_m * 12 - running) * homes
        o["if_it_keeps_todays_rent_once_repaid"] = {"surplus_a_year": surplus, "homes_it_buys_a_year_at_this_price": surplus / (price / homes)}
        vs = {}
        pub = o["while_the_bonds_run"]["the public's rate"]["a_month"]
        for name, up in rises.items():
            mkt = rent_m * (1 + up)
            vs[name] = {"market_a_month": mkt, "saved_a_month_public_rate": mkt - pub,
                        "saved_a_month_aaa": mkt - o["while_the_bonds_run"]["Aaa corporate bonds"]["a_month"],
                        "saved_a_month_once_repaid": mkt - running / 12,
                        "saved_over_the_bonds_all_its_renters_public_rate": (mkt - pub) * 12 * homes * BOND_YEARS,
                        "value_the_rise_adds_to_the_homes": up * price}          # rents and yields both held
        o["against_the_market_if_ghent_goes_car_free"] = vs
        # levers (ours): what the city's tax is a home, and the apartments' price at the quartiles of their few sales
        assessed = sum(stock[k]["assessed"] for k in grp if k in stock)
        o["the_city_tax_a_home_a_month"] = assessed * TAX / homes / 12 if assessed else None
        if "apartments" in grp:
            q = stock["apartments"]["sale_to_assessed_quartiles"]
            o["apartments_priced_at_their_sales_quartiles"] = {
                f"{x:.2f}": at_cost(price - grp["apartments"]["price"] + stock["apartments"]["assessed"] * x, homes,
                                    rates["the public's rate"])["a_month"] for x in (q[0], q[2])} if q else None
        # Jason's trustee terms (12-09): the land into trust on 30-year bonds; the owner keeps the building as trustee,
        # paid it level over 27.5 years with a capped return; then it passes to the trust owing nothing
        land_share = sum(stock[k]["assessed_land"] for k in grp if k in stock) / assessed if assessed else 0
        land, bldg = price * land_share, price * (1 - land_share)
        net = o["net_yield_on_market_price"]
        tr = {}
        for cap_name, cap in (("capped at the public's rate", rates["the public's rate"]), ("capped at the market's net yield", net)):
            pay_b = bldg * IB.pay(cap, TERM)
            a = (land * IB.pay(rates["the public's rate"], BOND_YEARS) + pay_b) / homes + running
            tr[cap_name] = {"a_month": a / 12, "against_todays_rent_share": a / (rent_m * 12) - 1,
                            "what_the_owner_keeps_of_the_buildings_value": pay_b / IB.pay(net, TERM) / bldg}
        o["trustee_terms"] = {"land_share_of_value": land_share, "land": land, "building": bldg, "rows": tr}
        out[gname] = o

    nocar_core = nocar * out["the buildings of two or more homes"]["homes"] / renters   # carless renters, spread evenly
    res = {
        "what": __doc__.strip().split("\n")[0],
        "stock": stock,
        "rented": {"renting_households_acs": renters, "in_buildings_of_two_or_more": mf, "scattered": scattered,
                   "scattered_unit_price_median": single, "by_kind": rented},
        "rent_today_a_month": rent_m, "running_a_home_a_month": running / 12,
        "trust": out,
        "renting_households_with_no_car": nocar, "of_them_in_the_buildings_if_spread_evenly": nocar_core,
        "a_renter_who_gives_up_a_car_a_month": g["cars_a_renting_household"] * car / 12,   # its cars, all of them: a household
        "a_renter_who_gives_up_its_cars_a_month_at_a_new_cars_cost": g["cars_a_renting_household"] * CC.NEW_CAR / 12,
        "assume": {"rates": rates, "bond_years": BOND_YEARS, "running_share_of_rent": RUNNING_SHARE,
                   "sales_since": SALES_SINCE, "sale_floor": SALE_FLOOR, "apartment_homes": "class least or area / 1,000 sq ft"},
        "note": "Prices are the roll's assessed values times each kind's median sale-to-assessed ratio since 2024; apartments "
                "rest on few sales. Rents are Ghent's median for every rented home, whatever its size or kind. Running "
                "costs are the money model's 40% of rent and include the city's tax. Real terms throughout.",
    }
    json.dump(res, open(os.path.join(OUT, f"ghent_trust{GB.AREA_TAG}.json"), "w"), indent=1)

    for k, s_ in stock.items():
        print(f"{s_['label']:40} accounts {s_['accounts']:4d} homes {s_['homes']:6.0f} assessed ${s_['assessed']/1e6:6.1f}M "
              f"x{s_['sale_to_assessed_median']:.2f} ({s_['sales_since_2024']} sales) market ${s_['market_value']/1e6:6.1f}M "
              f"owners {', '.join(f'{t} {v:.0%}' for t, v in list(s_['owner_types_share_of_homes'].items())[:3])}")
    print(f"renters {renters:.0f}: in buildings of 2+ {mf:.0f}; scattered {scattered:.0f} at ${single:,.0f}; today's rent ${rent_m:,.0f}, running ${running/12:,.0f}")
    for gname, o in out.items():
        print(f"== {gname}: {o['homes']:.0f} homes, ${o['price_at_market']/1e6:.1f}M (${o['price_a_home']:,.0f} a home; "
              f"{o['against_norfolks_five_year_general_capital_plan']:.2f}x the 5-yr general CIP); gross yield {o['gross_yield_on_market_price']:.1%}")
        for k, t in o["while_the_bonds_run"].items():
            print(f"   {k}: ${t['payments_a_year']/1e6:.1f}M/yr; rent at cost ${t['a_month']:,.0f} ({t['against_todays_rent_share']:+.0%}); "
                  + ", ".join(f"{kk} ${v['a_month']:,.0f}" for kk, v in o["by_kind"][k].items()))
        print(f"   once repaid ${running/12:,.0f}; or keep today's rent: ${o['if_it_keeps_todays_rent_once_repaid']['surplus_a_year']/1e6:.1f}M/yr, "
              f"{o['if_it_keeps_todays_rent_once_repaid']['homes_it_buys_a_year_at_this_price']:.0f} homes a year")
        print(f"   city tax a home ${o['the_city_tax_a_home_a_month']:,.0f}/mo; apartments at quartiles {o.get('apartments_priced_at_their_sales_quartiles')}")
        for k, v in o["trustee_terms"]["rows"].items():
            print(f"   trustee {k}: ${v['a_month']:,.0f} ({v['against_todays_rent_share']:+.0%}); owner keeps {v['what_the_owner_keeps_of_the_buildings_value']:.0%} of the building")
        for name, v in o["against_the_market_if_ghent_goes_car_free"].items():
            print(f"   market {name}: ${v['market_a_month']:,.0f}; saved ${v['saved_a_month_public_rate']:+,.0f} (Aaa {v['saved_a_month_aaa']:+,.0f}); "
                  f"once repaid {v['saved_a_month_once_repaid']:+,.0f}; over the bonds ${v['saved_over_the_bonds_all_its_renters_public_rate']/1e6:+,.0f}M; "
                  f"value of the rise ${v['value_the_rise_adds_to_the_homes']/1e6:.0f}M")
    print(f"carless renters {nocar:.0f}; in the buildings if spread evenly {nocar_core:.0f}")

if __name__ == "__main__":
    main()
