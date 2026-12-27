"""The front door's two pictures: Poplar Hall today, and the same frame with the shopping centers filled.
Measured: the City's building footprints, parking lots, streets with their posted limits, and water; the parks are OpenStreetMap's.
Modeled: the squares the "centres" level fills with homes (upcycle_in_place.layouts), 100 m each, four floors at most.
python3 scripts/poplar_hall_map.py   # from data/; writes poplar-hall-{today,filled}-{light,dark}.webp beside the front door"""
import io, json, math, os, sys
import numpy as np
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.collections import LineCollection, PolyCollection
from PIL import Image
from shapely.geometry import Polygon, box, shape
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."); os.chdir(D); sys.path.insert(0, "scripts")
import twin, upcycle_in_place as I

X0, X1, Y0, Y1 = -76.2300, -76.1990, 36.8408, 36.8590
KX = math.cos(math.radians(36.85)); frame = box(X0, Y0, X1, Y1); W_PX = 1500; H_PX = round(W_PX * (Y1 - Y0) / ((X1 - X0) * KX))
INK = {"light": dict(bg="#eef1f4", house="#b4bac2", lot="#dcd3c8", street="#ffffff", slow="#00805f", fast="#8f97a1", park="#9fd0a4", water="#cfe0ee", home="#d9641e"),
       "dark": dict(bg="#1c2025", house="#59616b", lot="#3a332c", street="#343a42", slow="#22b893", fast="#7d8590", park="#2f6b43", water="#1d3448", home="#e8803f")}


def polys(path):
    out = []
    for f in json.load(open(path))["features"]:
        if not f["geometry"]: continue
        g = shape(f["geometry"])
        if not g.envelope.intersects(frame): continue
        for p in getattr(g, "geoms", [g]):
            if p.geom_type == "Polygon": out.append((np.array(p.exterior.coords)[:, :2], [np.array(h.coords)[:, :2] for h in p.interiors]))
    return out


def patches(ps):
    from matplotlib.path import Path
    from matplotlib.patches import PathPatch
    for e, hs in ps:
        v, c = [], []
        for r in [e] + hs: v += list(map(tuple, r)); c += [Path.MOVETO] + [Path.LINETO] * (len(r) - 2) + [Path.CLOSEPOLY]
        yield PathPatch(Path(v, c))


houses, lots, water = polys("raw/buildings.geojson"), polys("raw/parking.geojson"), polys("raw/hydro_area.geojson")
league = next(shape(f["geometry"]) for f in json.load(open("raw/civic_leagues.geojson"))["features"] if f["properties"]["LEAGUE"] == "Poplar Hall")
slow, fast, rest = [], [], []
for f in json.load(open("raw/streets.geojson"))["features"]:
    g = shape(f["geometry"])
    if not g.envelope.intersects(frame): continue
    s = f["properties"]["SPEEDLIMIT"] or 0
    for ln in getattr(g, "geoms", [g]):
        a = np.array(ln.coords)[:, :2]
        (slow if 0 < s <= 20 and league.buffer(.0002).contains(ln.centroid) else fast if s >= 35 else rest).append(a)
def ring(pts):  # the file keeps a park's corners out of order; walk them around the middle
    a = np.array([(lo, la) for la, lo in pts]); c = a.mean(0); return a[np.argsort(np.arctan2(a[:, 1] - c[1], (a[:, 0] - c[0]) * KX))]


parks = [ring(q["pts"]) for q in json.load(open("raw/reach/dest/51710.json"))["park"] if len(q["pts"]) > 3]
parks = [p for p in parks if Polygon(p).envelope.intersects(frame)]

G = I.grid(); pop = np.nan_to_num(G["pop"]).astype(float); L = I.layouts(G); L = L if isinstance(L, dict) else next(a for a in L if isinstance(a, dict))
lon, lat = (np.asarray(a) for a in twin.to_lonlat(G["f"], G["X"], G["Y"])); dx, dy = .05 / (111.32 * KX), .05 / 110.57
new = (L["centres"] - pop > 1) & (lon > X0 - dx) & (lon < X1 + dx) & (lat > Y0 - dy) & (lat < Y1 + dy)
fill = [[(x - .88 * dx, y - .88 * dy), (x + .88 * dx, y - .88 * dy), (x + .88 * dx, y + .88 * dy), (x - .88 * dx, y + .88 * dy)] for x, y in zip(lon[new], lat[new])]

for theme, C in INK.items():
    for name in ("today", "filled"):
        fig = plt.figure(figsize=(W_PX / 200, H_PX / 200), dpi=200); ax = fig.add_axes([0, 0, 1, 1]); ax.set_axis_off(); ax.set_xlim(X0, X1); ax.set_ylim(Y0, Y1); ax.set_aspect(1 / KX); fig.patch.set_facecolor(C["bg"])
        
        def add(ps, col, z):
            for q in patches(ps): q.set(facecolor=col, edgecolor="none", zorder=z); ax.add_patch(q)
        add(water, C["water"], 1); ax.add_collection(PolyCollection(parks, facecolors=C["park"], zorder=2)); add(lots, C["lot"], 3)
        ax.add_collection(LineCollection(rest, colors=C["street"], linewidths=1.6, zorder=4)); ax.add_collection(LineCollection(fast, colors=C["fast"], linewidths=3.2, zorder=6, capstyle="round"))
        ax.add_collection(LineCollection(slow, colors=C["slow"] if name == "today" else C["street"], linewidths=2.6 if name == "today" else 1.6, zorder=5, capstyle="round"))
        add(houses, C["house"], 7)
        if name == "filled": ax.add_collection(PolyCollection(fill, facecolors=C["home"], edgecolors="none", zorder=8, alpha=.92))
        b = io.BytesIO(); fig.savefig(b, dpi=200, facecolor=C["bg"]); plt.close(fig)
        Image.open(b).convert("RGB").resize((W_PX, H_PX)).save(f"../poplar-hall-{name}-{theme}.webp", quality=84, method=6)
at = lambda lo, la: (round(100 * (lo - X0) / (X1 - X0), 1), round(100 * (Y1 - la) / (Y1 - Y0), 1))
print(W_PX, H_PX, "filled squares", len(fill), "| label positions (left %, top %): house", at(-76.2177, 36.8547), "park", at(-76.2172, 36.8427), "mall", at(-76.2062, 36.8535), "Military Hwy", at(-76.2101, 36.847), "school", at(-76.2132, 36.8452))
