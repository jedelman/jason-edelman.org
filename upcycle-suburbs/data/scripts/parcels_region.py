"""The seven cities' parcels on the model's ground (2026-12-11; Jason: "we should also pull real estate data from the
other cities. It might reveal some things").

Reads data/raw/parcels_region/<fips>.csv (fetch_parcels_region.py: the regional planning body's parcel layer, with
assessed values for Virginia Beach, Chesapeake, Norfolk, Newport News and Portsmouth, and parcels without values for
Hampton and Suffolk) and places every parcel, by its centroid, on the five-floor layout:

  new city     squares that are homes and shops after the move, and the parks woven into them
  given back   squares that become orchard or marsh
  unchanged    squares the model leaves alone (bases, industry, open ground, water)
  outside      beyond the model's 44 x 36 km frame

and by what the square is today (homes ground = residential or mixed; shops ground = commercial). A parcel is whole
on the square its centroid falls in, as Norfolk's are in unsprawl_flows.py, so a large parcel that spans many squares
counts on one.

What it measures, city by city:
  1. Assessed land and total value on each kind of ground, against what the regional climate fund assumed
     (flows_five.json: Norfolk's assessor scaled by ACS owner values and FHFA county land shares).
  2. What sits on ground given back that is not homes ground: the fund swaps homes only.
  3. Who owns it (owner types) and where the owner's mail goes, where a city shares those fields.
  4. What is already public on the new city's ground.
  5. House lots: the size of a lot on homes ground (and, in Virginia Beach, on residentially zoned ground).

The check that it reads true: Norfolk's homes given back, measured here from the regional layer on homes ground,
against the same measured from Norfolk's own assessor by use (unsprawl_flows.py).

    python3 scripts/parcels_region.py
"""
import json
import os
import sys

import numpy as np
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import twin                                                      # noqa: E402
import unsprawl_ledger as L                                      # noqa: E402

RAW = os.path.join(HERE, "..", "raw", "parcels_region")
OUT = os.path.join(HERE, "..", "output", "parcels_region.json")
FLOWS = os.path.join(HERE, "..", "output", "flows_five.json")
VETO = os.path.join(HERE, "..", "output", "veto_five.json")
CITY = {"810": "Virginia Beach", "550": "Chesapeake", "710": "Norfolk", "700": "Newport News", "740": "Portsmouth",
        "650": "Hampton", "800": "Suffolk"}
AFTER = {"residential": "new city", "mixed": "new city", "park": "new city", "given back": "given back",
         "marsh": "given back"}
TODAY = {"residential": "homes", "mixed": "homes", "commercial": "shops"}
GROUNDS = ["new city", "given back", "unchanged", "outside"]
ACRE = 4046.8564224                                              # square metres
LOT = (150.0, 2 * ACRE)                                          # a house lot, for the lot-size measure


def grids():
    P = json.load(open(L.PAGE_IN))
    Q = json.load(open(L.FIVE_IN))
    ny, nx = Q["ny"], Q["nx"]
    c0 = L.unpack(P["today"]["classes"], np.uint8, (ny, nx))
    c1 = L.unpack(Q["five"]["classes"], np.uint8, (ny, nx))
    t = np.array([TODAY.get(c, "other") for c in P["classes"]], dtype=object)[c0]
    a = np.array([AFTER.get(c, "unchanged") for c in Q["classes"]], dtype=object)[c1]
    park = np.array([c == "park" for c in Q["classes"]])[c1]
    marsh = np.array([c == "marsh" for c in Q["classes"]])[c1]
    return ny, nx, Q["cell_km"], t, a, park, marsh


def load(fips, G):
    ny, nx, C, t, a, park, marsh = G
    d = pd.read_csv(os.path.join(RAW, f"{fips}.csv"), dtype={"parcelid": str, "zoning": str, "owner_type": str,
                                                              "mail": str, "yr_built": str})
    for c in ("owner_type", "mail", "zoning"):
        d[c] = d[c].fillna("")
    d["unit"] = False
    if fips == "810":
        # Virginia Beach's condominium units: land only in the regional layer; land, building and total from the
        # city's sales table where the unit has ever changed hands (fetch_parcels_region.vb_units)
        d["unit"] = ~d.parcelid.str.endswith("0000")
        u = pd.read_csv(os.path.join(RAW, "810_units.csv"), dtype={"parcelid": str}).drop_duplicates("parcelid")
        u = u[u.tot > 0].set_index("parcelid")
        hit = d.unit & d.parcelid.isin(u.index)
        for c in ("land", "imp", "tot"):
            d.loc[hit, c] = d.loc[hit, "parcelid"].map(u[c]).to_numpy(float)
        d["unit_valued"] = hit
    x, y = twin.to_km(twin.FRAMES["hr"], d.lon.to_numpy(float), d.lat.to_numpy(float))
    j = np.floor((x + twin.W_KM / 2) / C).astype(int)
    i = np.floor((twin.H_KM / 2 - y) / C).astype(int)
    ok = (i >= 0) & (i < ny) & (j >= 0) & (j < nx)
    ii, jj = np.where(ok, i, 0), np.where(ok, j, 0)
    d["ground"] = np.where(ok, a[ii, jj], "outside")
    d["today"] = np.where(ok, t[ii, jj], "outside")
    d["park"] = ok & park[ii, jj]
    d["marsh"] = ok & marsh[ii, jj]
    d["valued"] = d.tot.fillna(0) > 0
    for c in ("land", "imp", "tot", "area_m2"):
        d[c] = d[c].fillna(0.0)
    return d


def tot(d):
    v = d[d.valued]
    return {"parcels": int(len(d)), "valued": int(len(v)), "km2": round(float(d.area_m2.sum()) / 1e6, 3),
            "valued_km2": round(float(v.area_m2.sum()) / 1e6, 3), "land": float(d.land.sum()),
            "imp": float(d.imp.sum()), "tot": float(d.tot.sum()),
            "land_per_m2": float(v.land.sum() / v.area_m2.sum()) if v.area_m2.sum() else None}


def quart(s):
    s = np.sort(np.asarray(s, float))
    if not len(s):
        return None
    q = lambda p: float(s[min(len(s) - 1, int(p * len(s)))])
    return {"lots": int(len(s)), "p25_m2": q(.25), "median_m2": q(.5), "p75_m2": q(.75), "mean_m2": float(s.mean()),
            "median_acres": q(.5) / ACRE, "mean_acres": float(s.mean()) / ACRE,
            "share_quarter_acre_or_more": float((s >= ACRE / 4).mean()),
            "share_under_an_eighth": float((s < ACRE / 8).mean())}


def city(fips, G):
    d = load(fips, G)
    has_val = bool(d.valued.any())
    has_own = bool((d.owner_type != "").mean() > 0.5)
    has_mail = bool((d.mail != "").mean() > 0.5)
    has_zone = bool((d.zoning != "").mean() > 0.5)
    out = {"shares": {"values": has_val, "owner": has_own, "mail": has_mail, "zoning": has_zone},
           "all": tot(d), "ground": {}, "ground_today": {}}
    if fips == "810":
        out["condominium_units"] = {"units": int(d.unit.sum()), "valued_from_sales_table": int(d.unit_valued.sum()),
                                    "land": float(d[d.unit].land.sum()), "tot": float(d[d.unit].tot.sum())}
    for g in GROUNDS:
        e = d[d.ground == g]
        out["ground"][g] = tot(e)
        out["ground_today"][g] = {k: tot(e[e.today == k]) for k in ("homes", "shops", "other") if (e.today == k).any()}
    out["new_city_parks"] = tot(d[d.park])
    out["given_back_marsh"] = tot(d[d.marsh])
    out["given_back_orchard"] = tot(d[(d.ground == "given back") & ~d.marsh])
    if has_own:
        out["owners"] = {g: {k: tot(e) for k, e in d[d.ground == g].groupby("owner_type")} for g in GROUNDS[:2]}
        own_all = d[d.ground.isin(GROUNDS[:3])]
        out["owners_frame"] = {k: tot(e) for k, e in own_all.groupby("owner_type")}
        pub = d[(d.owner_type == "public")]
        out["public"] = {g: tot(pub[pub.ground == g]) for g in GROUNDS}
        out["public"]["share_of_new_city_km2"] = (out["public"]["new city"]["km2"] / out["ground"]["new city"]["km2"]
                                                   if out["ground"]["new city"]["km2"] else None)
    if has_mail:
        m = d[d.mail != ""]
        out["mail"] = {g: {k: tot(e) for k, e in m[m.ground == g].groupby("mail")} for g in GROUNDS[:2]}
        hm = m[(m.today == "homes") & (m.ground != "outside")]
        out["mail_homes_ground"] = {k: tot(e) for k, e in hm.groupby("mail")}
    # house lots: a parcel on homes ground, of house-lot size, built on where the city shares values
    lot = d[(d.today == "homes") & (d.area_m2 >= LOT[0]) & (d.area_m2 <= LOT[1])]
    if has_val:
        lot = lot[lot.imp > 0]
    out["lots"] = {"homes_ground": quart(lot.area_m2), "built_on_only": has_val,
                   "given_back": quart(lot[lot.ground == "given back"].area_m2),
                   "new_city": quart(lot[lot.ground == "new city"].area_m2)}
    if has_zone and fips == "810":
        z = d[d.zoning.str.match(r"^R\d") & (d.imp > 0) & (d.area_m2 >= LOT[0]) & (d.area_m2 <= LOT[1])]
        out["lots"]["zoned_residential"] = quart(z.area_m2)
        out["lots"]["by_zone"] = {k: quart(e.area_m2) for k, e in z.groupby(z.zoning.str.extract(r"^(R\d+)")[0])
                                  if len(e) >= 1000}
    return out


def fund_check(cities, F):
    """The regional fund's uses with what is measured here put through its own formula (unsprawl_flows.py):
    uses = the new city's land (every use) + swaps on homes given back, where a city's swaps are
    (homes' value given back - farmland) * falling + farmland * flat. Homes given back are measured here on homes
    ground, which also holds the churches, schools and corner shops on those squares; Norfolk, where homes are known
    by use, gives the ratio of one to the other, and it is applied to the other cities. Hampton and Suffolk share no
    values, so their estimates stand."""
    by = F["by_city"]
    A = np.array([[r["given_back_value"] - r["farmland"], r["farmland"]] for r in by.values()])
    falling, flat = np.linalg.lstsq(A, np.array([r["swaps"] for r in by.values()]), rcond=None)[0]
    nf = cities["Norfolk"]
    ratio = by["Norfolk"]["given_back_value"] / nf["ground_today"]["given back"]["homes"]["tot"]
    out = {"falling": float(falling), "flat": float(flat), "homes_by_use_over_homes_ground_norfolk": ratio,
           "estimate": dict(F["uses"]), "by_city": {}}
    need = 0.0
    for n, c in cities.items():
        e = by[n]
        if c["shares"]["values"] and n != "Norfolk":
            land = c["ground"]["new city"]["land"]
            gb = c["ground_today"]["given back"].get("homes", {}).get("tot", 0.0) * ratio
            how = "measured"
        else:
            land, gb = e["new_city_land"], e["given_back_value"]
            how = "measured by use (unsprawl_flows.py)" if n == "Norfolk" else "estimate stands"
        sw = (gb - e["farmland"]) * falling + e["farmland"] * flat
        shops = c["ground_today"]["given back"].get("shops", {})
        out["by_city"][n] = {"how": how, "new_city_land": land, "homes_given_back": gb, "swaps": sw, "uses": land + sw,
                             "estimate_uses": e["new_city_land"] + e["swaps"],
                             "shops_ground_given_back": {"tot": shops.get("tot", 0.0), "land": shops.get("land", 0.0)}}
        need += land + sw
    pv_years = F["uses"]["total"] / F["charge_per_household_a_year"]
    out["uses_total"] = need
    out["charge_per_household_a_year"] = need / pv_years
    out["estimate_charge"] = F["charge_per_household_a_year"]
    out["shops_ground_given_back_total"] = sum(v["shops_ground_given_back"]["tot"] for v in out["by_city"].values())
    # who the pooled fund pays for, by veto.py's arithmetic: a city's own charge against the pooled one
    if os.path.exists(VETO):
        V = json.load(open(VETO))["fund"]
        hh = {n: r["households_on_trust_ground"] for n, r in V["by_city"].items()}
        H = sum(hh.values())
        years = V["present_value"] / (V["pooled_charge"] * H)          # present value of a dollar a year, a household
        pooled = need / (H * years)
        out["pool"] = {"pooled_charge": pooled, "by_city": {}}
        for n in hh:
            own = out["by_city"][n]["uses"] / (hh[n] * years)
            out["pool"]["by_city"][n] = {
                "households_on_trust_ground": hh[n], "own_charge": own,
                "pays_in_less_takes_out_a_household_a_year": pooled - own,
                "pays_in_less_takes_out_a_year": (pooled - own) * hh[n],
                "estimate_pays_in_less_takes_out_a_year": V["by_city"][n]["pays_in_less_takes_out_a_year"],
                "pooled_charge_of_the_other_six_if_it_is_out": (need - out["by_city"][n]["uses"]) / ((H - hh[n]) * years)}
    return out


def main():
    G = grids()
    F = json.load(open(FLOWS))["climate_fund_region"]
    conc = json.load(open(os.path.join(RAW, "concentration.json")))
    out = {"layout": "five floors, rule 12", "source": "Hampton Roads Planning District Commission, Hampton Roads"
           " Regional Parcels (HRGeo_Parcels_Public), fetched 2026-12-11; layer last updated 2026-02-27 to 03-02",
           "cities": {}}
    for fips, name in CITY.items():
        if not os.path.exists(os.path.join(RAW, f"{fips}.csv")):
            continue
        c = city(fips, G)
        f = F["by_city"][name]
        c["fund_estimate"] = {k: f[k] for k in ("value", "land", "land_share", "frame_share", "given_back_share",
                                                "given_back_value", "given_back_land", "new_city_land", "swaps",
                                                "households")}
        c["fund_measured"] = name == "Norfolk"
        if name in conc and conc[name].get("top_share"):
            c["concentration"] = {"owners": conc[name]["owners"], "value": conc[name]["value"],
                                  "top_share": conc[name]["top_share"]}
        out["cities"][name] = c
    out["fund"] = fund_check(out["cities"], F)
    json.dump(out, open(OUT, "w"), indent=1)

    B = 1e9
    print(f"{'':15}{'parcels':>9}{'in frame':>9}{'valued':>8}{'land $B':>9}{'total $B':>9}{'land share':>11}")
    for n, c in out["cities"].items():
        a = c["all"]
        inf = sum(c["ground"][g]["parcels"] for g in GROUNDS[:3])
        print(f"{n:15}{a['parcels']:9,}{inf:9,}{a['valued']:8,}{a['land'] / B:9.2f}{a['tot'] / B:9.2f}"
              f"{(a['land'] / a['tot'] if a['tot'] else 0):11.3f}")
    print("\nnew city's ground: assessed land, every use, $B (measured here | the fund's estimate)")
    for n, c in out["cities"].items():
        g = c["ground"]["new city"]
        print(f"{n:15}{g['land'] / B:8.2f} |{c['fund_estimate']['new_city_land'] / B:6.2f}   km2 {g['km2']:7.2f}"
              f"   $/m2 {g['land_per_m2'] or 0:7.0f}   parks' part {c['new_city_parks']['land'] / B:5.2f}")
    print("\nground given back: total value $B (homes ground | shops ground | other) against the fund's homes")
    for n, c in out["cities"].items():
        t = c["ground_today"]["given back"]
        v = lambda k: t.get(k, {}).get("tot", 0) / B
        l = lambda k: t.get(k, {}).get("land", 0) / B
        print(f"{n:15}{v('homes'):7.2f} |{v('shops'):6.2f} |{v('other'):6.2f}   fund {c['fund_estimate']['given_back_value'] / B:6.2f}"
              f"   land {l('homes'):6.2f} |{l('shops'):5.2f} |{l('other'):5.2f}   fund {c['fund_estimate']['given_back_land'] / B:5.2f}"
              f"   $/m2 {c['ground']['given back']['land_per_m2'] or 0:5.0f}")
    fc = out["fund"]
    print(f"\nthe fund's uses with these put through its formula, $B (measured | estimate); homes by use are"
          f" {fc['homes_by_use_over_homes_ground_norfolk']:.3f} of homes ground in Norfolk")
    for n, v in fc["by_city"].items():
        print(f"{n:15}{v['uses'] / B:7.2f} |{v['estimate_uses'] / B:6.2f}   new city's land {v['new_city_land'] / B:5.2f}"
              f"  swaps {v['swaps'] / B:6.2f}   shops ground given back, outside the fund: {v['shops_ground_given_back']['tot'] / B:5.2f}"
              f"   ({v['how']})")
    print(f"{'all seven':15}{fc['uses_total'] / B:7.2f} |{fc['estimate']['total'] / B:6.2f}   charge a household a year"
          f" ${fc['charge_per_household_a_year']:,.0f} | ${fc['estimate_charge']:,.0f}   shops ground given back"
          f" ${fc['shops_ground_given_back_total'] / B:.2f}B")
    if "pool" in fc:
        print(f"\nwho the pooled fund pays for (a year, $M: measured | estimate); pooled charge ${fc['pool']['pooled_charge']:,.0f}")
        for n, v in sorted(fc["pool"]["by_city"].items(), key=lambda kv: kv[1]["pays_in_less_takes_out_a_year"]):
            print(f"{n:15}{v['pays_in_less_takes_out_a_year'] / 1e6:8,.0f} |{v['estimate_pays_in_less_takes_out_a_year'] / 1e6:6,.0f}"
                  f"   own charge ${v['own_charge']:,.0f}   the six's charge if it is out ${v['pooled_charge_of_the_other_six_if_it_is_out']:,.0f}")
    print("\nbelow the 2100 line against the rest of the ground given back: assessed land a square metre")
    for n, c in out["cities"].items():
        m, o = c["given_back_marsh"], c["given_back_orchard"]
        if m["land_per_m2"] and o["land_per_m2"]:
            print(f"{n:15}below the line ${m['land_per_m2']:5.0f}  ({m['valued_km2']:6.2f} km2, land ${m['land'] / B:5.2f}B,"
                  f" total ${m['tot'] / B:5.2f}B)   the rest ${o['land_per_m2']:5.0f}   new city ${c['ground']['new city']['land_per_m2']:5.0f}")
    print("\nowners, share of assessed value on ground given back | on the new city's ground")
    for n, c in out["cities"].items():
        if "owners" not in c:
            continue
        for g in GROUNDS[:2]:
            o = c["owners"][g]
            key = "tot" if c["shares"]["values"] else "km2"
            s = sum(x[key] for x in o.values()) or 1
            print(f"{n:15}{g:11}" + "  ".join(f"{k or 'none'} {x[key] / s:.1%}" for k, x in
                                              sorted(o.items(), key=lambda kv: -kv[1][key])) + f"   (by {key})")
    print("\npublic land")
    for n, c in out["cities"].items():
        if "public" in c:
            p = c["public"]
            print(f"{n:15}" + "  ".join(f"{g}: {p[g]['km2']:.2f} km2, land ${p[g]['land'] / B:.2f}B" for g in GROUNDS[:3])
                  + f"   share of new city's parcels' ground {p['share_of_new_city_km2'] or 0:.1%}")
    print("\nwhere the owner's mail goes, parcels on homes ground in the frame")
    for n, c in out["cities"].items():
        if "mail_homes_ground" in c:
            m = c["mail_homes_ground"]
            s = sum(x["parcels"] for x in m.values())
            print(f"{n:15}" + "  ".join(f"{k} {x['parcels'] / s:.1%}" for k, x in sorted(m.items(), key=lambda kv: -kv[1]["parcels"])))
    print("\nhouse lots on homes ground (acres: median, mean; share a quarter acre or more; share under an eighth)")
    for n, c in out["cities"].items():
        q = c["lots"]["homes_ground"]
        if q:
            print(f"{n:15}{q['lots']:8,} lots  median {q['median_acres']:.3f}  mean {q['mean_acres']:.3f}"
                  f"  >=1/4: {q['share_quarter_acre_or_more']:.1%}  <1/8: {q['share_under_an_eighth']:.1%}"
                  + ("" if c["lots"]["built_on_only"] else "   (every parcel: no values to tell built from vacant)"))
        z = c["lots"].get("zoned_residential")
        if z:
            print(f"{'  zoned R':15}{z['lots']:8,} lots  median {z['median_acres']:.3f}  mean {z['mean_acres']:.3f}"
                  f"  >=1/4: {z['share_quarter_acre_or_more']:.1%}  <1/8: {z['share_under_an_eighth']:.1%}")
    print("\nconcentration: share of privately held assessed value held by the largest owners")
    for n, c in out["cities"].items():
        if "concentration" in c:
            k = c["concentration"]
            print(f"{n:15}{k['owners']:8,} owners  ${k['value'] / B:6.2f}B  " + "  ".join(f"top {a}: {b:.1%}" for a, b in k["top_share"].items()))


if __name__ == "__main__":
    main()
