"""The records the parcel explorer loads: one per building it knows, without lot numbers.  python3 publish.py all.json ghent.json out.json"""
import json, sys, pickle, gzip
A, G, out = json.load(open(sys.argv[1])), json.load(open(sys.argv[2])), sys.argv[3]
U = json.load(open("union.json")); COVER = pickle.load(open("rec.pkl", "rb"))["cover"]
by = {r["i"]: r for r in A}; recs, of, at = [], [[] for _ in G["buildings"]], {}
for i, u in enumerate(U):
    if u.get("e") is None: continue
    for j in COVER.get(i, [i]):
        if j not in by: continue
        if j not in at: at[j] = len(recs); recs.append({k: v for k, v in by[j].items() if k not in ("p", "i")})
        if at[j] not in of[u["e"]]: of[u["e"]].append(at[j])
t = json.dumps({"about": "Ghent's buildings, one record each. Roofs measured from the 2024 USGS laser survey; fronts read from the City assessor's photos where m has 2. How they were made and what every key means: data/scripts/buildings/README.md", "recs": recs, "of": of}, separators=(",", ":"))
open(out, "w").write(t); n = sum(bool(x) for x in of); lots = sum(1 for b, x in zip(G["buildings"], of) if b.get("parcel") and x)
print(len(recs), "records for", n, "of", len(of), "explorer buildings,", lots, "on lots;", len(t) // 1024, "KB,", len(gzip.compress(t.encode())) // 1024, "KB gz; measured roof", sum(bool(r["m"] & 1) for r in recs), "read front", sum(bool(r["m"] & 2) for r in recs))
