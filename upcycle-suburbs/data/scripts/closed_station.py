"""What a closed train station does to the region's numbers. OpenStreetMap still lists Newport News's old Amtrak station (9304 Warwick
Boulevard), which closed on August 22, 2024, and the region study counted it as a way out of town. output/closed_station.json has the
squares near it that are within an hour of a way out only because of it, on today's buses, on the new map, and on the map with homes on the
strip malls. This takes the trip away from the dots of the front page's drawing that stand in those squares, and counts again.
    cd upcycle-suburbs/data && python3 scripts/closed_station.py"""
import json, math
import numpy as np
from scipy.spatial import cKDTree

LAT, LON, K = 36.85474, -76.217729, 111195; KX = K * math.cos(math.radians(LAT))      # the drawing's zero
D = json.load(open("output/closed_station.json")); R = json.load(open("../front/region.json")); RUNS = ["today", "new", "new_centres"]
trees = [cKDTree([((lo - LON) * KX, (la - LAT) * K) for la, lo in D["squares"][r]]) for r in RUNS]
was, now = np.zeros((3, 9)), np.zeros((3, 9)); here = np.zeros(3)                      # people by how many of the eight they reach, and those here now who reach all eight in the end
for key, d in R["dots"]:
    P = np.array(d).reshape(-1, 2) * 10.
    for i, v in enumerate(key):
        if v < 0: continue                                                             # on a base, or not here yet
        lost = (trees[i].query(P, p=np.inf)[0] < 200).sum(); was[i, v] += len(P); now[i, v] += len(P) - lost; now[i, max(v - 1, 0)] += lost
        if i == 2 and key[0] >= 0: here += [len(P), len(P) * (v == 8), (len(P) - lost) * (v == 8)]
share = lambda a: [round(float(100 * x), 1) for x in a[:, 8] / a.sum(1)]
D["whole_week"] = dict(with_the_station=dict(zip(RUNS, share(was)), people_here_now=round(100 * here[1] / here[0], 1)), without_it=dict(zip(RUNS, share(now)), people_here_now=round(100 * here[2] / here[0], 1)))
assert D["whole_week"]["with_the_station"]["new"] == R["places"][8][1]                 # the dots say what the study says
json.dump(D, open("output/closed_station.json", "w"), separators=(",", ":")); print(json.dumps(D["whole_week"], indent=1))
