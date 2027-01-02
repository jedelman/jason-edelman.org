"""How tall the buildings around the six neighborhoods are, where anybody has said: Overture Maps' December 2026 buildings, read from its public bucket.

Overture passes on OpenStreetMap's own heights and floor counts where it has them, and Microsoft's estimates from overhead pictures for most of the rest. The outlines we draw
are OpenStreetMap's; these only say how tall. Each is written as a point inside the building.

    python3 scripts/places_heights.py      # from data/, needs duckdb; under a minute; writes raw/places/heights_PLACE.json
"""
import json, os, re, subprocess, sys, time
import duckdb
sys.path.insert(0, "scripts")
from places import PLACES, K, KX, local
R = 1500.0

if __name__ == "__main__":
    t0 = time.time(); s3 = "https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/"; ls = subprocess.run(["curl", "-s", "-A", "research-fetch/0.1", s3 + "?list-type=2&prefix=release/&delimiter=/"], capture_output=True, text=True).stdout; rel = sorted(re.findall(r"release/(20[0-9.-]+)/", ls)); pick = [r for r in rel if r.startswith("2026-12")] or rel; print("release", pick[-1], flush=True)
    c = duckdb.connect(); [c.execute(q) for q in ("INSTALL httpfs", "LOAD httpfs", "INSTALL spatial", "LOAD spatial", "SET s3_region='us-west-2'", "CREATE OR REPLACE SECRET open (TYPE s3, PROVIDER config, KEY_ID '', SECRET '', REGION 'us-west-2')")]; os.makedirs("raw/places", exist_ok=True)
    la = [p[0] for p in PLACES.values()]; lo = [p[1] for p in PLACES.values()]; box = " OR ".join(f"(bbox.xmin BETWEEN {o - R / KX} AND {o + R / KX} AND bbox.ymin BETWEEN {a - R / K} AND {a + R / K})" for a, o in PLACES.values())
    rows = c.execute(f"""SELECT ST_X(ST_PointOnSurface(geometry)), ST_Y(ST_PointOnSurface(geometry)), height, num_floors, sources[1].dataset FROM read_parquet('s3://overturemaps-us-west-2/release/{pick[-1]}/theme=buildings/type=building/*', hive_partitioning=1)
        WHERE bbox.xmin BETWEEN {min(lo) - .02} AND {max(lo) + .02} AND bbox.ymin BETWEEN {min(la) - .02} AND {max(la) + .02} AND ({box})""").fetchall(); print(len(rows), "buildings", round(time.time() - t0), "s", flush=True)
    for s in PLACES:
        v = []
        for x, y, h, f, src in rows:
            a, b = local(s, x, y)
            if abs(a) < R and abs(b) < R: v.append([round(a, 1), round(b, 1), None if h is None else round(h, 1), f, src])
        json.dump(dict(release=pick[-1], list=v), open(f"raw/places/heights_{s}.json", "w")); print(s, len(v), "with a height", sum(q[2] is not None for q in v), "floors", sum(q[3] is not None for q in v))
