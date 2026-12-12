"""No one city: what each of the seven holds, and what the other six lose if it says no.

Jason, 2026-12-11: "no one city should be able to keep us all car dependent". Rule 12 (unsprawl.py) gives each city
its own layout on its own ground, so one city's no leaves the other six layouts as they are. This script asks what
else one city holds, on the five-floor layout with rules 12 and 2b:

1. The fund. Each city's share of the regional climate fund's uses (flows_five.json), the charge its households
   would carry on their own, what they pay in less what they take out when the charge is pooled, and the pooled
   charge of the other six if that city is out.
2. The rapid network (reach/hundred.py rules 2, 2b and 2c). The hubs, rapid stops and crossings on each city's
   ground, and a test: with one city's ground barred (no stop, no hub, no shore of a crossing, no stretch of line
   whose land leg passes over it), are the other six still joined to each other, to a hub, to the airport, to a
   train? Asked two ways: of the lines as drawn (what is left of them), and of the rules (could lines be drawn?).
   Run with rule 2b alone, which uses one harbour crossing, and with rule 2c, which puts a line over both
   bridge-tunnels.
3. Work. Each city's jobs after the move (power_five.json), and the jobs left in the other six.

It is a strict test and a rough one: a city that says no is treated as a hole in the map, links are straight lines
(one that clips less than CLIP_KM of a city it neither starts nor ends in is taken as the line's to bend), and it
does not route a single trip. The routed version (the city kept as it is today, the six rerouted) is the
fuller test and is not run.

    python3 scripts/veto.py        # writes output/veto_five.json
"""
import heapq
import json
import math
import os
import sys

import numpy as np

os.environ.setdefault("LAYOUT", "five")
HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.normpath(os.path.join(HERE, ".."))
sys.path.insert(0, os.path.join(DATA, "reach"))
import hundred as Hn                                            # noqa: E402

OUT = os.path.join(DATA, "output")
SEVEN = ["Virginia Beach", "Norfolk", "Chesapeake", "Hampton", "Portsmouth", "Newport News", "Suffolk"]
JOBS_NEED = Hn.JOBS
CLIP_KM = 0.5


def fund():
    F = json.load(open(os.path.join(OUT, "flows_five.json")))["climate_fund_region"]
    pv, on, charge = F["uses"]["total"], F["households_on_trust_ground"]["after"], F["charge_per_household_a_year"]
    factor = pv / (on * charge)                                 # present value of a dollar a year on the fund's terms
    scale = on / sum(v["frame_households"] for v in F["by_city"].values())
    out = {}
    for c in SEVEN:
        v = F["by_city"][c]
        uses, hh = v["new_city_land"] + v["swaps"], v["frame_households"] * scale
        own = uses / factor / hh
        out[c] = dict(households_on_trust_ground=round(hh), share_of_households=round(hh / on, 4),
                      uses=round(uses), share_of_uses=round(uses / pv, 4),
                      charge_if_it_carried_its_own=round(own), pooled_charge=round(charge),
                      pays_in_less_takes_out_a_household_a_year=round(charge - own),
                      pays_in_less_takes_out_a_year=round((charge - own) * hh),
                      pooled_charge_of_the_other_six_if_it_is_out=round((pv - uses) / factor / (on - hh)))
    # the rate the fund carries (Jason, 12-11: "Ground rent."): households in proportion to the market's ground rent,
    # commercial ground at the market's rent. One city out: the share of their ground rent the other six would pay.
    rate = F.get("rate")
    carried = None
    if rate:
        for c in SEVEN:
            v = rate["by_city"][c]
            out[c]["carried"] = dict(
                ground_rent_a_household_a_year=round(v["ground_rent_a_household_a_year"]), charge=round(v["charge"]),
                market_take=round(v["market_take"]), own_fund=round(v["own_fund"]),
                against_own_fund=round(v["against_own_fund"], 3),
                pays_in_less_takes_out_a_year=round(v["pays_in_less_takes_out_a_year"]),
                share_of_ground_rent_the_six_pay_if_it_is_out=round(v["share_of_ground_rent_the_six_pay_if_it_is_out"], 4))
        carried = dict(design=rate["design"], share_of_market_ground_rent=round(rate["share_of_market_ground_rent"], 4),
                       average_charge=round(rate["average_charge_a_household_a_year"]),
                       share_of_market_take=round(rate["share_of_market_take"], 3))
    return dict(present_value=round(pv), pooled_charge=round(charge), carried_rate=carried, by_city=out,
                note="Virginia Beach, Chesapeake, Newport News and Portsmouth from their own parcels; Norfolk by use;"
                     " Hampton and Suffolk guessed (README, the fund on the cities' own parcels).")


def jobs():
    P = json.load(open(os.path.join(OUT, "power_five.json")))["layouts"]["home"]["by_city"]
    tot = sum(P[c]["jobs_after"] for c in P)
    return dict(frame=round(tot), need_within_45_minutes=JOBS_NEED,
                by_city={c: dict(jobs_after=round(P[c]["jobs_after"]), share=round(P[c]["jobs_after"] / tot, 4),
                                 jobs_in_the_other_six=round(sum(P[d]["jobs_after"] for d in SEVEN if d != c)))
                         for c in SEVEN})


def joined(stops, hubs, people, home, edges, out_city):
    """With out_city's ground barred: what share of the other six's people at rapid stops is still joined to a hub,
    the airport, a train, and to the largest piece. edges: {(a, b): [(km, cities touched), ...]} over node keys."""
    live = [k for k in list(stops) + list(hubs) if home[k] != out_city]
    adj = {k: {} for k in live}
    for (a, b), ways in edges.items():
        if a in adj and b in adj:
            w = next((km for km, cs in sorted(ways, key=lambda x: x[0]) if out_city not in cs), None)
            if w is not None:
                adj[a][b] = adj[b][a] = min(w, adj[a].get(b, 1e9))

    def reach(srcs):
        dd = {s: 0.0 for s in srcs}
        q = [(0.0, s) for s in srcs]
        while q:
            d0, u = heapq.heappop(q)
            if d0 > dd.get(u, 1e9):
                continue
            for v, w in adj[u].items():
                if d0 + w < dd.get(v, 1e9):
                    dd[v] = d0 + w
                    heapq.heappush(q, (d0 + w, v))
        return dd
    hl = [h for h in hubs if h in adj]
    d_hub = reach(hl)
    d_air = reach([h for h in hl if h == "HORF"])
    d_rail = reach([h for h in hl if "Amtrak" in h])
    seen, pieces = set(), []
    for s in live:
        if s in seen or s in hubs:
            continue
        comp, stack = [], [s]
        seen.add(s)
        while stack:
            u = stack.pop()
            comp.append(u)
            for v in adj[u]:
                if v not in seen:
                    seen.add(v)
                    stack.append(v)
        pieces.append(comp)
    mine = [s for s in stops if s in adj]
    ppl = lambda ii: float(sum(people[i] for i in ii))          # noqa: E731
    tot = ppl(mine)
    big = set(max(pieces, key=ppl)) if pieces else set()
    by = {}
    for c in SEVEN:
        if c == out_city:
            continue
        m = [s for s in mine if home[s] == c]
        if not m or not ppl(m):
            by[c] = dict(people_at_rapid_stops=0)
            continue
        ok = [s for s in m if s in d_hub]
        by[c] = dict(people_at_rapid_stops=round(ppl(m)),
                     joined_to_a_hub=round(ppl(ok) / ppl(m), 4),
                     joined_to_the_airport=round(ppl([s for s in m if s in d_air]) / ppl(m), 4),
                     joined_to_a_train=round(ppl([s for s in m if s in d_rail]) / ppl(m), 4),
                     in_the_largest_piece=round(ppl([s for s in m if s in big]) / ppl(m), 4),
                     km_to_the_nearest_hub=round(sum(people[s] * d_hub[s] for s in ok) / max(1e-9, ppl(ok)), 1))
    cut = sum(v["people_at_rapid_stops"] * (1 - v["joined_to_the_airport"]) for v in by.values()
              if v["people_at_rapid_stops"])
    return dict(hubs_left=[h[1:].replace("_", " ") for h in hl], people_at_rapid_stops=round(tot), pieces=len(pieces),
                largest_piece_share=round(ppl([s for s in mine if s in big]) / tot, 4) if tot else None,
                joined_to_a_hub=round(ppl([s for s in mine if s in d_hub]) / tot, 4) if tot else None,
                joined_to_the_airport=round(ppl([s for s in mine if s in d_air]) / tot, 4) if tot else None,
                joined_to_a_train=round(ppl([s for s in mine if s in d_rail]) / tot, 4) if tot else None,
                people_cut_from_the_airport=round(cut), by_city=by)


def network(two_ways):
    Hn.TWO_WAYS = two_ways
    U, twin, H, new, nc, chosen, f, W = Hn.load()
    G = Hn.Geo(twin, f, W)
    X, Y = H["X"], H["Y"]
    grid = U.city_grid(H)
    names = U.CITY_ORDER

    def city(p):
        cx, cy = twin.cell_of(np.array([p[0]]), np.array([p[1]]))
        if not (0 <= cx[0] < twin.NX and 0 <= cy[0] < twin.NY):
            return "Elsewhere"
        return names[grid[cy[0], cx[0]]]

    def cities_on(a, b):
        """The cities the straight line a-b touches: the two it ends in, and any other it runs over for more than
        CLIP_KM (sampled each 100 m, open water left out)."""
        L = math.dist(a, b)
        n = max(2, int(L / 0.1) + 1)
        xs, ys = np.linspace(a[0], b[0], n), np.linspace(a[1], b[1], n)
        cx, cy = twin.cell_of(xs, ys)
        ok = (cx >= 0) & (cx < twin.NX) & (cy >= 0) & (cy < twin.NY)
        dry = ok.copy()
        dry[ok] = ~W[cy[ok], cx[ok]]
        lab = grid[cy[dry], cx[dry]]
        step = L / (n - 1)
        return {city(a), city(b)} | {names[i] for i in np.unique(lab) if (lab == i).sum() * step > CLIP_KM}

    lines, nodes, _ = Hn.rapid_tree(G, X, Y, new)               # nodes: (x, y, key, people at the stop)
    P = [(a, b) for a, b, _, _ in nodes]
    n = len(nodes)
    key = [k for _, _, k, _ in nodes]
    home = {k: city(p) for k, p in zip(key, P)}
    people = {k: nodes[i][3] for i, k in enumerate(key)}
    hubs = [k for k in key if k.startswith("H")]
    stops = [k for k in key if not k.startswith("H")]
    XS = Hn.crossings(G)
    shore = [(city(u), city(v)) for u, v, _ in XS]

    # could lines be drawn: rule 2b's links (and rule 2c's), each with the cities it touches
    rules = {}
    for a in range(n):
        for b in range(a + 1, n):
            ways = []
            if math.dist(P[a], P[b]) <= Hn.LINK_KM and G.crossable(P[a], P[b]):
                ways.append((math.dist(P[a], P[b]), frozenset(cities_on(P[a], P[b]))))
            for (u, v, km), (cu, cv) in zip(XS, shore):
                for s, t in ((u, v), (v, u)):
                    d1, d2 = math.dist(P[a], s), math.dist(t, P[b])
                    if d1 + d2 <= Hn.LINK_KM and G.crossable(P[a], s) and G.crossable(t, P[b]):
                        ways.append((d1 + km + d2, frozenset(cities_on(P[a], s) | cities_on(t, P[b]) | {cu, cv})))
            if ways:
                rules[(key[a], key[b])] = ways
    tunnels = []
    if two_ways:
        for a, b, km, s, t in Hn.tunnel_ends(G, P, XS):
            cs = frozenset(cities_on(P[a], s) | cities_on(t, P[b]) | {city(s), city(t)})
            rules.setdefault((key[a], key[b]), []).append((km, cs))
            tunnels.append(dict(between=[key[a], key[b]], km=round(km, 1), shores=[city(s), city(t)]))

    # the lines as drawn: every stretch between two stops of a line, with the cities it touches
    drawn, where = {}, dict(home)
    for ln in lines:
        for (x0, y0, k0), (x1, y1, k1) in zip(ln, ln[1:]):
            where.setdefault(k0, city((x0, y0)))
            where.setdefault(k1, city((x1, y1)))
            cs = frozenset(cities_on((x0, y0), (x1, y1)) | {where[k0], where[k1]})
            drawn.setdefault((k0, k1), []).append((math.dist((x0, y0), (x1, y1)), cs))
    mids = [k for k in where if k not in home]                  # stops along a line and at a shore: nobody counted there
    ppl_d = {**people, **{k: 0.0 for k in mids}}

    def both(out_city):
        return dict(as_drawn=joined(stops + mids, hubs, ppl_d, where, drawn, out_city),
                    by_the_rules=joined(stops, hubs, people, home, rules, out_city))

    R = json.load(open(os.path.join(OUT, "rail_five.json")))
    holds = {}
    for c in SEVEN:
        holds[c] = dict(hubs=[h[1:].replace("_", " ") for h in hubs if home[h] == c],
                        rapid_stops=sum(1 for s in stops if home[s] == c),
                        people_at_rapid_stops=round(sum(people[s] for s in stops if home[s] == c)),
                        rapid_corridor_km=R["land_corridor_by_city_km_split_at_the_line"].get(c, 0.0),
                        crossings_with_a_shore_here=[dict(km=round(km, 2), shores=sorted({cu, cv}))
                                                     for (u, v, km), (cu, cv) in zip(XS, shore) if c in (cu, cv)])
    return dict(rule="One city's ground is barred: no rapid stop, no hub, no shore of a crossing, and no stretch of "
                     "line whose land leg passes over it.",
                two_ways_across=two_ways, lines=len(lines), stops=len(stops), hubs=[h[1:].replace("_", " ") for h in hubs],
                bridge_tunnel_links=tunnels,
                crossings=[dict(km=round(km, 2), shores=[cu, cv]) for (u, v, km), (cu, cv) in zip(XS, shore)],
                holds=holds, nobody_out=both(None), out={c: both(c) for c in SEVEN})


def show(name, N):
    print("==", name, "| lines", N["lines"], "| bridge-tunnel links", N["bridge_tunnel_links"])
    for how in ("as_drawn", "by_the_rules"):
        print("  ", how)
        print(f"    {'out':16}{'pieces':>7}{'a hub':>8}{'airport':>9}{'train':>8}{'cut from airport':>18}")
        for c in [None] + SEVEN:
            r = (N["nobody_out"] if c is None else N["out"][c])[how]
            print(f"    {c or 'nobody':16}{r['pieces']:7}{r['joined_to_a_hub']:8.1%}{r['joined_to_the_airport']:9.1%}"
                  f"{r['joined_to_a_train']:8.1%}{r['people_cut_from_the_airport']:18,}  "
                  + ", ".join(f"{d} {1 - v['joined_to_the_airport']:.0%}" for d, v in r["by_city"].items()
                              if v["people_at_rapid_stops"] and v["joined_to_the_airport"] < 1 and c != "Norfolk"))


if __name__ == "__main__":
    out = dict(layout="five floors, rules 8 to 12", fund=fund(), jobs=jobs(),
               network_rule_2b_alone=network(False), network=network(True))
    json.dump(out, open(os.path.join(OUT, "veto_five.json"), "w"), indent=1)
    print("hubs:", {c: v["hubs"] for c, v in out["network"]["holds"].items() if v["hubs"]})
    show("rule 2b alone", out["network_rule_2b_alone"])
    show("with rule 2c", out["network"])
