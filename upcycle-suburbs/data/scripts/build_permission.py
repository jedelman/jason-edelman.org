"""Assets for what permission would buy (permission/index.html): the analysis, with the leagues, the chosen corners and
the home blocks placed on Study 1's map. Reads data/output/norfolk_permission.json (analyze_permission.py) and
city/city.json (build_city.py, for the league outlines in Study 1's pixel space, which it rebuilds to place the
points); writes permission/permission.json.

    python3 data/scripts/build_permission.py
"""
import json
import os

from build_city import pixel_space

HERE = os.path.dirname(__file__)
OUTD = os.path.join(HERE, "../output")
CITY = os.path.join(HERE, "../../city")
PAGE = os.path.join(HERE, "../../permission")


def main():
    os.makedirs(PAGE, exist_ok=True)
    J = json.load(open(os.path.join(OUTD, "norfolk_permission.json")))
    C = json.load(open(os.path.join(CITY, "city.json")))
    px, H = pixel_space()
    assert H == C["h"], (H, C["h"])
    s = J["siting"]
    out = {k: J[k] for k in ("method", "limits", "kinds", "legacy_small_shops_on_residential_lots", "small_shops",
                             "small_shops_off_fast", "price", "ceiling", "scenarios", "spending", "tax_rate", "target_leagues")}
    out["siting"] = {k: v for k, v in s.items() if k not in ("sites", "home_blocks")}
    out["siting"]["sites"] = [px(x, y) for x, y in s["sites"]]
    out["siting"]["home_blocks"] = [[*px(x, y), hu, w] for x, y, hu, w in s["home_blocks"]]
    out.update(w=C["w"], h=H, leagues=[{k: r[k] for k in ("n", "d", "kind", "homes") if k in r} for r in C["leagues"]])
    with open(os.path.join(PAGE, "permission.json"), "w") as f:
        json.dump(out, f, separators=(",", ":"))
    print(f"permission.json: {len(out['siting']['sites'])} corners, {len(out['siting']['home_blocks'])} home blocks, "
          f"{os.path.getsize(os.path.join(PAGE, 'permission.json')) / 1e3:.0f} KB")


if __name__ == "__main__":
    main()
