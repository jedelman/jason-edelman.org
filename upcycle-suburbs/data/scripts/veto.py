"""No one city: what each of the seven holds, and what the other six lose if it says no.

Jason, 2026-12-11: "no one city should be able to keep us all car dependent". Rule 12 (unsprawl.py) gives each city
its own layout on its own ground, so one city's no leaves the other six layouts as they are. This script asks what
else one city holds, on the five-floor layout with rules 12 and 2b:

1. The fund. Each city's share of the regional climate fund's uses (flows_five.json), the charge its households
   would carry on their own, what they pay in less what they take out when the charge is pooled, and the pooled
   charge of the other six if that city is out.
2. The rapid network (reach/hundred.py rule 2 and 2b). The hubs, rapid stops and crossings on each city's ground,
   and a test: with one city's ground barred (no stop, no hub, no shore of a crossing, no link whose land leg passes
   over it), can rule 2b's own link rules still join the other six to each other, to a hub, to the airport, to a
   train? This tests whether a network can be drawn, not the one that was drawn.
3. Work. Each city's jobs after the move (power_five.json), and the jobs left in the other six.

   Run twice: with rule 2b as written (a link over a crossing may have 10 km of land legs in all, which leaves out
   Interstate 64's bridge-tunnel by 1.5 km), and with 12 km, which lets it in.

It is a strict test and a rough one: a city that says no is treated as a hole in the map, links are straight lines,
and it does not route a single trip. The routed version (the city kept as it is today, the six rerouted) is the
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
    return dict(present_value=round(pv), pooled_charge=round(charge), by_city=out,
                note="Land values outside Norfolk are estimates (README, the regional fund).")


def jobs():
    P = json.load(open(os.path.join(OUT, "power_five.json")))["layouts"]["home"]["by_city"]
    tot = sum(P[c]["jobs_after"] for c in P)
    return dict(frame=round(tot), need_within_45_minutes=JOBS_NEED,
                by_city={c: dict(jobs_after=round(P[c]["jobs_after"]), share=round(P[c]["jobs_after"] / tot, 4),
                                 jobs_in_the_other_six=round(sum(P[d]["jobs_after"] for d in SEVEN if d != c)))
                         for c in SEVEN})


def network(via_km=None):
    via_km = via_km or Hn.LINK_KM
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
        """Every city the straight line a-b passes over, sampled each 100 m (open water left out)."""
        L = math.dist(a, b)
        n = max(2, int(L / 0.1) + 1)
        xs, ys = np.linspace(a[0], b[0], n), np.linspace(a[1], b[1], n)
        cx, cy = twin.cell_of(xs, ys)
        ok = (cx >= 0) & (cx < twin.NX) & (cy >= 0) & (cy < twin.NY)
        dry = ok.copy()
        dry[ok] = ~W[cy[ok], cx[ok]]
        return {names[i] for i in np.unique(grid[cy[dry], cx[dry]])}

    _, nodes, _ = Hn.rapid_tree(G, X, Y, new)                   # (x, y, key, people at the stop)
    P = [(a, b) for a, b, _, _ in nodes]
    n = len(nodes)
    home = [city(p) for p in P]
    is_hub = [k.startswith("H") for _, _, k, _ in nodes]
    XS = Hn.crossings(G)
    shore = [(city(u), city(v)) for u, v, _ in XS]

    # rule 2b's links, each with the cities it touches: (km, cities)
    links = {}
    for a in range(n):
        for b in range(a + 1, n):
            ways = []
            if math.dist(P[a], P[b]) <= Hn.LINK_KM and G.crossable(P[a], P[b]):
                ways.append((math.dist(P[a], P[b]), frozenset(cities_on(P[a], P[b]))))
            for (u, v, km), (cu, cv) in zip(XS, shore):
                for s, t in ((u, v), (v, u)):
                    d1, d2 = math.dist(P[a], s), math.dist(t, P[b])
                    if d1 + d2 <= via_km and G.crossable(P[a], s) and G.crossable(t, P[b]):
                        ways.append((d1 + km + d2, frozenset(cities_on(P[a], s) | cities_on(t, P[b]) | {cu, cv})))
            if ways:
                links[(a, b)] = sorted(ways, key=lambda w: w[0])

    def run(out_city):
        live = [i for i in range(n) if home[i] != out_city]
        adj = {i: {} for i in live}
        for (a, b), ways in links.items():
            if a in adj and b in adj:
                w = next((km for km, cs in ways if out_city not in cs), None)
                if w is not None:
                    adj[a][b] = adj[b][a] = w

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
        hubs = [i for i in live if is_hub[i]]
        air = [i for i in hubs if nodes[i][2] == "HORF"]
        rail = [i for i in hubs if "Amtrak" in nodes[i][2]]
        d_hub, d_air, d_rail = reach(hubs), reach(air), reach(rail)
        # pieces of the network among the stops (hubs aside)
        seen, pieces = set(), []
        for s in live:
            if s in seen or is_hub[s]:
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
        stops = [i for i in live if not is_hub[i]]
        ppl = lambda ii: float(sum(nodes[i][3] for i in ii))    # noqa: E731
        tot = ppl(stops)
        big = max(pieces, key=ppl) if pieces else []
        by = {}
        for c in SEVEN:
            if c == out_city:
                continue
            mine = [i for i in stops if home[i] == c]
            if not mine:
                by[c] = dict(people_at_rapid_stops=0)
                continue
            by[c] = dict(people_at_rapid_stops=round(ppl(mine)),
                         joined_to_a_hub=round(ppl([i for i in mine if i in d_hub]) / ppl(mine), 4),
                         joined_to_the_airport=round(ppl([i for i in mine if i in d_air]) / ppl(mine), 4),
                         joined_to_a_train=round(ppl([i for i in mine if i in d_rail]) / ppl(mine), 4),
                         in_the_largest_piece=round(ppl([i for i in mine if i in big]) / ppl(mine), 4),
                         km_to_the_nearest_hub=round(sum(nodes[i][3] * d_hub[i] for i in mine if i in d_hub)
                                                     / max(1e-9, ppl([i for i in mine if i in d_hub])), 1))
        return dict(hubs_left=[nodes[i][2][1:].replace("_", " ") for i in hubs],
                    people_at_rapid_stops=round(tot), pieces=len(pieces),
                    largest_piece_share=round(ppl(big) / tot, 4) if tot else None,
                    joined_to_a_hub=round(ppl([i for i in stops if i in d_hub]) / tot, 4) if tot else None,
                    joined_to_the_airport=round(ppl([i for i in stops if i in d_air]) / tot, 4) if tot else None,
                    joined_to_a_train=round(ppl([i for i in stops if i in d_rail]) / tot, 4) if tot else None,
                    by_city=by)

    R = json.load(open(os.path.join(OUT, "rail_five.json")))
    holds = {}
    for c in SEVEN:
        holds[c] = dict(hubs=[nodes[i][2][1:].replace("_", " ") for i in range(n) if is_hub[i] and home[i] == c],
                        rapid_stops=sum(1 for i in range(n) if not is_hub[i] and home[i] == c),
                        people_at_rapid_stops=round(sum(nodes[i][3] for i in range(n) if not is_hub[i] and home[i] == c)),
                        rapid_corridor_km=R["land_corridor_by_city_km_split_at_the_line"].get(c, 0.0),
                        crossings_with_a_shore_here=[dict(km=round(km, 2), shores=sorted({cu, cv}))
                                                     for (u, v, km), (cu, cv) in zip(XS, shore) if c in (cu, cv)])
    return dict(land_legs_to_a_crossing_km=via_km,
                rule="One city's ground is barred: no rapid stop, no hub, no shore of a crossing, and no link whose "
                     "land leg passes over it. The other six keep rule 2b's link rules.",
                stops=sum(1 for h in is_hub if not h), hubs=[nodes[i][2][1:].replace("_", " ") for i in range(n) if is_hub[i]],
                crossings=[dict(km=round(km, 2), shores=[cu, cv]) for (u, v, km), (cu, cv) in zip(XS, shore)],
                holds=holds, nobody_out=run(None), out={c: run(c) for c in SEVEN})


def show(key, N):
    print("==", key, "(land legs to a crossing:", N["land_legs_to_a_crossing_km"], "km)")
    b = N["nobody_out"]
    print(f"{'out':16}{'pieces':>7}{'largest':>9}{'a hub':>8}{'airport':>9}{'train':>8}  hubs left")
    print(f"{'nobody':16}{b['pieces']:7}{b['largest_piece_share']:9.1%}{b['joined_to_a_hub']:8.1%}"
          f"{b['joined_to_the_airport']:9.1%}{b['joined_to_a_train']:8.1%}  {b['hubs_left']}")
    for c in SEVEN:
        r = N["out"][c]
        print(f"{c:16}{r['pieces']:7}{r['largest_piece_share']:9.1%}{r['joined_to_a_hub']:8.1%}"
              f"{r['joined_to_the_airport']:9.1%}{r['joined_to_a_train']:8.1%}  {r['hubs_left']}")
        for d, v in r["by_city"].items():
            if v["people_at_rapid_stops"] and (v["joined_to_a_hub"] < 1 or v["joined_to_the_airport"] < 1 or v["in_the_largest_piece"] < 1):
                print(f"    {d:14} hub {v['joined_to_a_hub']:.0%}  airport {v['joined_to_the_airport']:.0%}  "
                      f"train {v['joined_to_a_train']:.0%}  largest piece {v['in_the_largest_piece']:.0%}  ({v['people_at_rapid_stops']:,} people)")


if __name__ == "__main__":
    out = dict(layout="five floors, rules 8 to 12, network rule 2b", fund=fund(), jobs=jobs(), network=network(),
               network_with_interstate_64=network(12.0))
    json.dump(out, open(os.path.join(OUT, "veto_five.json"), "w"), indent=1)
    print("hubs:", {c: v["hubs"] for c, v in out["network"]["holds"].items() if v["hubs"]})
    print("crossings:", [(x["km"], x["shores"]) for x in out["network"]["crossings"]])
    for key in ("network", "network_with_interstate_64"):
        show(key, out[key])
