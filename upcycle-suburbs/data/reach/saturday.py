"""Saturday, out of town: who can reach a beach, and a big wild place, door to door without a car.
Usage (from data/): python3 -I reach/saturday.py prep   -> output/reach_u/sat_{today,unsprawled,hundred}.cfg.json
                    python3 -I reach/saturday.py        -> output/saturday.json
prep copies the today, unsprawled and hundred configs (reach/unsprawled.py prep, reach/hundred.py) and adds the beach
and wild destinations on the Saturday window only.
Reads the Saturday-only router runs (reach/reach.py with the sat_*.cfg.json configs: departures 11:00, 11:20, 11:40 on
Saturday 2026-12-12, winter service) and the places from reach/fetch_nature.py (raw/reach/nature/hr.json).
A trip ends at the nearest edge of the beach or the wild place, not at a gate or a trailhead, so times read low.
Wild places are named parks and reserves of 1 km2 (247 acres) or more, open to the public, off the bases."""
import json, os, sys
R = "output/reach_u"; ACRES = 247.105
if sys.argv[1:] == ["prep"]:
    for k, label in (("today", "today"), ("unsprawled", "unsprawled"), ("hundred", "aim for 100"),
                     ("five", "five floors, a fifth park"), ("hundred_five", "aim for 100, five floors")):   # unsprawl.py rules 8-10
        if not os.path.exists(f"{R}/{k}.cfg.json"): continue
        c = json.load(open(f"{R}/{k}.cfg.json")); c["name"] = f"Hampton Roads, {label}, Saturday"
        c["extra_dest"] = {"beach": "raw/reach/nature/hr.json", "wild": "raw/reach/nature/hr.json"}
        c["extra_needs"] = {"beach": "sat", "wild": "sat"}; c["only_windows"] = ["sat"]
        json.dump(c, open(f"{R}/sat_{k}.cfg.json", "w"), indent=1)
    raise SystemExit
NAT = json.load(open("raw/reach/nature/hr.json"))
LAYOUTS = [("today", "Today, today's Saturday buses", f"{R}/sat_today.json"),
           ("today15", "Today, every route every 15 minutes", f"{R}/sat_today15.json"),
           ("unsprawled", "Unsprawled, today's Saturday buses", f"{R}/sat_unsprawled.json"),
           ("unsprawled15", "Unsprawled, every route every 15 minutes", f"{R}/sat_unsprawled15.json"),
           ("hundred15", "Aim for 100 (its own network)", f"{R}/sat_hundred15.json"),
           ("nature15", "Aim for 100 plus the Saturday lines", f"{R}/sat_nature15.json"),   # reach/nature_lines.py
           # five floors, a fifth of the city park (unsprawl.py rules 8-10; LAYOUT=five in hundred.py and nature_lines.py)
           ("five15", "Five floors, every route every 15 minutes", f"{R}/sat_five15.json"),
           ("hundred15_five", "Five floors, Aim for 100 (its own network)", f"{R}/sat_hundred15_five.json"),
           ("nature15_five", "Five floors, Aim for 100 plus the Saturday lines", f"{R}/sat_nature15_five.json")]
def wq(pairs, q):
    """Weighted quantile of (value, weight) pairs."""
    pairs = sorted(pairs); tot = sum(w for _, w in pairs); acc = 0
    for v, w in pairs:
        acc += w
        if acc >= q * tot: return v
out = {"places": {"beach": len(NAT["beach"]), "wild": len(NAT["wild"]),
                  "wild_acres": round(sum(p["km2"] for p in NAT["wild"]) * ACRES), "green": NAT["green"]},
       "layouts": {}}
for key, label, path in LAYOUTS:
    if not os.path.exists(path): continue
    D = json.load(open(path)); B = D["bg"]; pop = sum(o["pop"] for o in B)
    L = {"label": label, "people": round(pop), "saturday_trips": D["service"]["saturday"]}
    for k in ("beach", "wild"):
        L[k] = {f"within_{c}": round(100 * sum(o["pop"] for o in B if o[k] <= c) / pop, 1) for c in (30, 45, 60)}
        L[k]["median_min"] = wq([(o[k], o["pop"]) for o in B], 0.5)
    # acres of wild place within the hour, and within 45 minutes
    for c in (45, 60):
        ac = [(sum(NAT["wild"][int(i)]["km2"] for i, m in o.get("wild_pl", {}).items() if m <= c) * ACRES, o["pop"]) for o in B]
        L[f"wild_acres_{c}"] = {"median": round(wq(ac, 0.5)), "mean": round(sum(a * w for a, w in ac) / pop),
                                "share_1000_acres": round(100 * sum(w for a, w in ac if a >= 1000) / pop, 1)}
    reach = {}
    for o in B:
        for i, m in o.get("wild_pl", {}).items():
            if m <= 60: reach[int(i)] = reach.get(int(i), 0) + o["pop"]
    L["wild_reached_by_most"] = [{"name": NAT["wild"][i]["name"], "acres": round(NAT["wild"][i]["km2"] * ACRES),
                                  "share": round(100 * n / pop, 1)} for i, n in sorted(reach.items(), key=lambda kv: -kv[1])[:8]]
    out["layouts"][key] = L
json.dump(out, open("output/saturday.json", "w"), indent=1)
print(f"{'':44}{'beach 30/45/60':>20}{'med':>6}{'wild 30/45/60':>20}{'med':>6}{'acres in 60: median / mean':>30}{'1,000+ acres':>14}")
for key, L in out["layouts"].items():
    b, w, a = L["beach"], L["wild"], L["wild_acres_60"]
    print(f"{L['label']:44}{b['within_30']:6.1f}{b['within_45']:6.1f}{b['within_60']:6.1f}{b['median_min']:8.0f}"
          f"{w['within_30']:6.1f}{w['within_45']:6.1f}{w['within_60']:6.1f}{w['median_min']:8.0f}{a['median']:16,}{a['mean']:12,}{a['share_1000_acres']:12.1f}%")
for key, L in out["layouts"].items():
    print(key, "|", "; ".join(f"{p['name']} {p['share']}%" for p in L["wild_reached_by_most"][:6]))
print(out["places"])
