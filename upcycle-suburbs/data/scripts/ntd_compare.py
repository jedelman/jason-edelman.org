"""Transit cost per resident by urbanized area, and bus cost per hour by system size, from the National Transit Database.

    cd upcycle-suburbs/data && python3 -I scripts/ntd_compare.py

Downloads NTD report year 2024 metrics by agency, mode and type of service (data.transportation.gov dataset
ekg5-frzt) into raw/ntd/ (not committed), then prints: fixed-route operating cost, revenue hours and trips per resident
for each urbanized area (summed over agencies by primary urbanized area; fixed routes are every mode but demand
response, demand taxi, vanpool and publicos), and bus (MB) cost and riders per revenue hour by system size. The README's
"Aim for 100" section uses these.
"""
import os
import json
import math
import collections
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "..", "raw", "ntd")
URL = "https://data.transportation.gov/resource/ekg5-frzt.json?report_year=2024&$limit=50000"
NOT_FIXED = {"DR", "DT", "VP", "PB"}


def load():
    os.makedirs(RAW, exist_ok=True)
    p = os.path.join(RAW, "metrics2024.json")
    if not os.path.exists(p):
        urllib.request.urlretrieve(URL, p)
    return json.load(open(p))


def main():
    d = load()
    f = lambda r, k: float(r.get(k) or 0)
    U = collections.defaultdict(lambda: dict(pop=0.0, op=0.0, h=0.0, trips=0.0))
    A = collections.defaultdict(lambda: [0.0, 0.0, 0.0, ""])
    for r in d:
        if r["mode"] == "MB":
            a = A[r["ntd_id"]]; a[0] += f(r, "total_operating_expenses"); a[1] += f(r, "vehicle_revenue_hours")
            a[2] += f(r, "unlinked_passenger_trips"); a[3] = r["agency"]
        u = U[r.get("uza_name") or "?"]
        u["pop"] = max(u["pop"], f(r, "primary_uza_population"))
        if r["mode"] in NOT_FIXED:
            continue
        u["op"] += f(r, "total_operating_expenses"); u["h"] += f(r, "vehicle_revenue_hours"); u["trips"] += f(r, "unlinked_passenger_trips")
    print(f"{'Urbanized area':44}{'pop M':>7}{'$/res':>7}{'hours/res':>10}{'trips/res':>10}")
    for name, u in sorted(U.items(), key=lambda kv: -kv[1]["pop"])[:40]:
        if "Non-UZA" in name or not u["pop"]:
            continue
        p = u["pop"]
        print(f"{name[:43]:44}{p/1e6:7.2f}{u['op']/p:7.0f}{u['h']/p:10.2f}{u['trips']/p:10.1f}")
    u = U["Virginia Beach--Norfolk, VA"]; p = u["pop"]
    print(f"{'Virginia Beach--Norfolk, VA':44}{p/1e6:7.2f}{u['op']/p:7.0f}{u['h']/p:10.2f}{u['trips']/p:10.1f}")
    pts = [(h, c / h, t / h) for c, h, t, _ in A.values() if h > 20000]
    xs = [math.log(h) for h, c, t in pts]; ys = [math.log(c) for h, c, t in pts]
    mx, my = sum(xs) / len(xs), sum(ys) / len(ys)
    b = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sum((x - mx) ** 2 for x in xs)
    print(f"\nbus systems over 20,000 revenue hours: {len(pts)}; elasticity of cost per hour to hours {b:+.3f}")
    for lo, hi in ((2e4, 1e5), (1e5, 3e5), (3e5, 1e6), (1e6, 3e6), (3e6, 1e9)):
        c = sorted(x for h, x, t in pts if lo <= h < hi); t = sorted(t for h, x, t in pts if lo <= h < hi)
        print(f"  {lo:>11,.0f} to {min(hi, 1e9):,.0f} hours: {len(c):3d} systems, median ${c[len(c)//2]:.0f} an hour, {t[len(t)//2]:.1f} riders an hour")
    for nid in ("30083", "50066", "20008"):   # HRT, CTA, MTA New York City Transit
        c, h, t, n = A[nid]
        print(f"  {n[:45]:45} ${c/h:.2f} an hour, {t/h:.1f} riders an hour, ${c/t:.2f} a trip, {h:,.0f} hours")


if __name__ == "__main__":
    main()
