"""OpenStreetMap's parks from reach/'s file, which keeps a park's corners out of order: walk them around the middle."""
import json, math
import numpy as np


def parks(path, kx=math.cos(math.radians(36.85))):
    out = []
    for q in json.load(open(path))["park"]:
        if len(q["pts"]) < 4: continue
        a = np.array([(lo, la) for la, lo in q["pts"]]); c = a.mean(0); out.append(a[np.argsort(np.arctan2(a[:, 1] - c[1], (a[:, 0] - c[0]) * kx))])
    return out
