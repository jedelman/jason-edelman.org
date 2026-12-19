# Rasterize the CEC Level III ecoregions of North America onto a quarter-degree lat/lon grid.
# usage: python3 eco_raster.py <shapefile base> <out json>
# Writes <out json> and, beside it, eco_names.json (the Level I and Level II names).
# Needs pyshp, Pillow and numpy.
import sys, json, math, os
import shapefile
from PIL import Image, ImageDraw
import numpy as np
src, out = sys.argv[1], sys.argv[2]
R, LAT0, LON0 = 6370997.0, math.radians(45), math.radians(-100)
def fwd(lat, lon):
    p, l = math.radians(lat), math.radians(lon) - LON0
    k = math.sqrt(2 / (1 + math.sin(LAT0) * math.sin(p) + math.cos(LAT0) * math.cos(p) * math.cos(l)))
    return R * k * math.cos(p) * math.sin(l), R * k * (math.cos(LAT0) * math.sin(p) - math.sin(LAT0) * math.cos(p) * math.cos(l))
r = shapefile.Reader(src)
names = [f[0] for f in r.fields[1:]]
x0, y0, x1, y1 = r.bbox
PX = 4000.0
W, H = int((x1 - x0) / PX) + 2, int((y1 - y0) / PX) + 2
img = Image.new('I', (W, H), 0)
dr = ImageDraw.Draw(img)
l3 = {}   # code -> index
n1, n2 = {}, {}
table = [None]
shapes = []
for sr in r.iterShapeRecords():
    d = dict(zip(names, sr.record))
    if d['NA_L1CODE'] == '0': continue
    n1[d['NA_L1CODE']] = d['NA_L1NAME'].strip(); n2[d['NA_L2CODE']] = d['NA_L2NAME'].strip()
    code = d['NA_L3CODE']
    if code not in l3:
        l3[code] = len(table)
        table.append({'c': code, 'n': d['NA_L3NAME'].strip(), 'l2': d['NA_L2NAME'].strip().title(), 'l1': int(d['NA_L1CODE'])})
    shapes.append((d['Shape_Area'], l3[code], sr.shape))
shapes.sort(key=lambda t: -t[0])
for _, idx, sh in shapes:
    pts, parts = sh.points, list(sh.parts) + [len(sh.points)]
    for a, b in zip(parts[:-1], parts[1:]):
        ring = [((x - x0) / PX, (y1 - y) / PX) for x, y in pts[a:b]]
        if len(ring) >= 3: dr.polygon(ring, fill=idx)
arr = np.array(img)
LON_A, LON_B, LAT_A, LAT_B, STEP = -170.0, -50.0, 14.0, 84.0, 0.25
cols, rows = int((LON_B - LON_A) / STEP), int((LAT_B - LAT_A) / STEP)
grid = np.zeros((rows, cols), dtype=np.int32)
for j in range(rows):
    lat = LAT_B - (j + 0.5) * STEP          # row 0 is the north edge
    for i in range(cols):
        lon = LON_A + (i + 0.5) * STEP
        x, y = fwd(lat, lon)
        px, py = int((x - x0) / PX), int((y1 - y) / PX)
        if 0 <= px < W and 0 <= py < H: grid[j, i] = arr[py, px]
print('regions', len(table) - 1, 'land cells', int((grid > 0).sum()), 'of', rows * cols)
json.dump({'lonA': LON_A, 'latB': LAT_B, 'step': STEP, 'cols': cols, 'rows': rows, 'table': table, 'grid': grid.flatten().tolist()}, open(out, 'w'))
json.dump({'l1': n1, 'l2': n2}, open(os.path.join(os.path.dirname(out) or '.', 'eco_names.json'), 'w'))
# spot checks
def at(lat, lon):
    j, i = int((LAT_B - lat) / STEP), int((lon - LON_A) / STEP)
    t = table[grid[j, i]]
    return (t['c'], t['n'], t['l2'], t['l1']) if t else None
for name, lat, lon in [('Norfolk VA', 36.85, -76.29), ('Tucson', 32.22, -110.97), ('Seattle', 47.61, -122.33), ('Churchill MB', 58.77, -94.17), ('Mexico City', 19.43, -99.13), ('Merida', 20.97, -89.62), ('Bismarck', 46.81, -100.78), ('Fairbanks', 64.84, -147.72), ('Miami', 25.76, -80.19), ('Los Angeles', 34.05, -118.24), ('Denver', 39.74, -104.99), ('Montreal', 45.50, -73.57), ('Iqaluit', 63.75, -68.52), ('Oaxaca', 17.07, -96.72), ('Chihuahua', 28.63, -106.07)]:
    print(name, at(lat, lon))
