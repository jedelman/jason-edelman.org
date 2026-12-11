"""How much park can be woven into the new city before a walk stops keeping places open.

Jason (12-11): "How much can we weave parks into the city (greenbelts, green streets, etc) without losing critical
density?"

Three kinds of green, three different costs:
  between  the country between the city's pieces. Already in the model (rule 6 of unsprawl.py) and in its numbers.
  street   the model's city square is streets for 0.36 of its ground (blocks are 0.64 of the land on downtown Norfolk's
           grid: a 20 m street every 100 m). Planting street costs no homes.
  block    park that takes ground buildings would stand on. With the same people on the same floors, the city has to
           spread by 1/(1-g) to make room for a share g of park, so everyone's walk holds (1-g) as many people.
           That's what this script works: the kinds of place a walk keeps (density_viability.py's thresholds) as g
           rises, for the edge resident (10th percentile), the 25th and the median, at four floors and at ten, and
           the floors that would hold the walk as it is (4 / (1-g)).
A first-order reading: it scales every resident's walk alike and leaves the city's shape alone. A bigger city has less
edge for its size, which helps a little; its transit lines and streets grow by the same 1/(1-g), which costs.

    python3 -I data/scripts/weave.py        # after density_viability.py; writes data/output/weave.json
"""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
V = json.load(open(os.path.join(HERE, "..", "output", "density_viability.json")))
FLOORS_K, BLOCK_SHARE, M2_ROOMS, ROOMS_SHARE, FLOORS = 285.0, 0.64, 40.0, 0.85, 4     # unsprawl.py rule 2, mass.py rule 7
NEW_NET_PER_RESIDENT = 366                                                             # README, Aim for 100: the new network alone
thr = sorted((k["threshold_walk_people"], k["kind"]) for k in V["kinds"] if k["threshold_walk_people"])
def kinds(W): return sum(1 for t, _ in thr if t <= W)
ground = 10000 / FLOORS_K                                             # m2 of city ground a resident
far = FLOORS_K / BLOCK_SHARE * M2_ROOMS / ROOMS_SHARE / 10000         # floor space over block ground
cover = far / FLOORS                                                  # share of a block under buildings at four floors
out = {"ground_m2_a_resident": round(ground, 1),
       "of_which": {"street": round(ground * (1 - BLOCK_SHARE), 1), "open_inside_blocks": round(ground * BLOCK_SHARE * (1 - cover), 1),
                    "under_buildings": round(ground * BLOCK_SHARE * cover, 1)},
       "shares_of_city_ground": {"street": round(1 - BLOCK_SHARE, 2), "open_inside_blocks": round(BLOCK_SHARE * (1 - cover), 2),
                                 "under_buildings": round(BLOCK_SHARE * cover, 2)},
       "far_on_blocks": round(far, 2), "block_cover_at_four_floors": round(cover, 2), "weave": [], "kinds_lost_in_order": [], "needs": {}}
U, T, B = (V["layouts"][k]["walk_people"] for k in ("unsprawled", "ten", "barcelona"))
for g in (0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6):
    out["weave"].append({"park_share": g, "walk_people_median": round(U["p50"] * (1 - g)),
                         "kinds_four_floors": {p: kinds(U[p] * (1 - g)) for p in ("p10", "p25", "p50")},
                         "kinds_ten_floors": {p: kinds(T[p] * (1 - g)) for p in ("p10", "p25", "p50")},
                         "floors_to_hold_the_walk": round(FLOORS / (1 - g), 1),
                         "new_network_per_resident": round(NEW_NET_PER_RESIDENT / (1 - g))})
out["kinds_lost_in_order"] = [{"kind": n, "needs": round(t), "lost_at_park_share": round(1 - t / U["p50"], 2)} for t, n in reversed(thr) if t <= U["p50"]][:12]
out["next_kinds_up"] = [{"kind": n, "needs": round(t), "floors": round(FLOORS * t / U["p50"], 1)} for t, n in thr if t > U["p50"]][:8]
for n in ("Supermarket", "Pharmacy", "Child care", "Cafe or snack bar", "Bar", "Bakery", "Physician's office"):
    t = next(t for t, k in thr if k == n)
    out["needs"][n] = {"needs": round(t), "edge_resident_keeps_until": round(1 - t / U["p10"], 2), "median_keeps_until": round(1 - t / U["p50"], 2)}
out["barcelona"] = {"walk_people": {k: round(v) for k, v in B.items()}, "kinds_median": kinds(B["p50"]),
                    "unsprawled_is_barcelona_less": round(1 - U["p50"] / B["p50"], 2)}
# Five floors, a fifth of the ground park (Jason, 12-11: "we get 20% parkland if we bump up to 5 floors. SOLD."):
# the same 285 people a square, so the layout, the needs and the network don't move. What a resident stands on then.
G5, F5 = 0.2, 5
fabric = ground * (1 - G5)                                            # city fabric a resident, at 5/4 the people a hectare
cover5 = far * (F5 / FLOORS) / F5                                     # floor space a hectare of block is 5/4 as much, on five floors
out["five_floors_a_fifth_park"] = {
    "people_a_square": round(FLOORS_K / (1 - G5) * (1 - G5)), "people_a_hectare_of_fabric": round(FLOORS_K / (1 - G5)),
    "m2_a_resident": {"park": round(ground * G5, 1), "street": round(fabric * (1 - BLOCK_SHARE), 1),
                      "open_inside_blocks": round(fabric * BLOCK_SHARE * (1 - cover5), 1), "under_buildings": round(fabric * BLOCK_SHARE * cover5, 1)},
    "street_planted_a_third_to_a_half_m2": [round(fabric * (1 - BLOCK_SHARE) / 3, 1), round(fabric * (1 - BLOCK_SHARE) / 2, 1)],
    "pocket_park_every_4_ha": {"park_m2": round(40000 * G5), "side_m": round((40000 * G5) ** 0.5), "farthest_home_m": round((100 ** 2 + 100 ** 2) ** 0.5)}}
json.dump(out, open(os.path.join(HERE, "..", "output", "weave.json"), "w"), indent=1)
print(json.dumps(out["five_floors_a_fifth_park"], indent=1))
print(json.dumps({k: v for k, v in out.items() if k not in ("weave", "kinds_lost_in_order", "next_kinds_up")}, indent=1))
for w in out["weave"]: print(w)
print([(k["kind"], k["lost_at_park_share"]) for k in out["kinds_lost_in_order"]])
print([(k["kind"], k["floors"]) for k in out["next_kinds_up"]])
