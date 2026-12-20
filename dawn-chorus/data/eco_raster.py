# Rasterize the ecological regions of North America onto a quarter-degree lat/lon grid.
# Canada, the United States and Mexico come from the CEC Level III map. Everything else on the continent
# (Greenland, Central America, the Caribbean, Bermuda) and Hawaii comes from the RESOLVE Ecoregions 2017 map.
# usage: python3 eco_raster.py <CEC shapefile base> <RESOLVE shapefile base> <out json>
# Writes <out json> and, beside it, eco_names.json (the CEC Level I and Level II names).
# Needs pyshp, Pillow and numpy.
import sys, json, math, os, collections
import shapefile
from PIL import Image, ImageDraw
import numpy as np
src, rsrc, out = sys.argv[1], sys.argv[2], sys.argv[3]
LON_A, LON_B, LAT_A, LAT_B, STEP = -190.0, -10.0, 5.0, 84.0, 0.25     # west of -180 is east longitude less 360 (the far Aleutians)
cols, rows = int((LON_B - LON_A) / STEP), int((LAT_B - LAT_A) / STEP)

# ---- CEC: drawn in its own projection, sampled at each cell's centre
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
grid = np.zeros((rows, cols), dtype=np.int32)
for j in range(rows):
    lat = LAT_B - (j + 0.5) * STEP          # row 0 is the north edge
    for i in range(cols):
        lon = LON_A + (i + 0.5) * STEP
        x, y = fwd(lat, lon)
        px, py = int((x - x0) / PX), int((y1 - y) / PX)
        if 0 <= px < W and 0 <= py < H: grid[j, i] = arr[py, px]
# An island too small to cover a cell's centre (the Pribilofs, Middleton, Sable) still gets the cell it lies in.
def inv(x, y):
    rho = math.hypot(x, y)
    if rho == 0: return math.degrees(LAT0), math.degrees(LON0)
    c = 2 * math.asin(rho / (2 * R))
    lat = math.asin(math.cos(c) * math.sin(LAT0) + y * math.sin(c) * math.cos(LAT0) / rho)
    lon = LON0 + math.atan2(x * math.sin(c), rho * math.cos(LAT0) * math.cos(c) - y * math.sin(LAT0) * math.sin(c))
    return math.degrees(lat), math.degrees(lon)
islets = 0
for _, idx, sh in shapes:
    pts, parts = sh.points, list(sh.parts) + [len(sh.points)]
    for a, b in zip(parts[:-1], parts[1:]):
        xs = [x for x, y in pts[a:b]]; ys = [y for x, y in pts[a:b]]
        if len(xs) < 3 or max(xs) - min(xs) > 60000 or max(ys) - min(ys) > 60000: continue
        lat, lon = inv((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2)
        if lon > 0: lon -= 360
        j, i = int((LAT_B - lat) / STEP), int((lon - LON_A) / STEP)
        if 0 <= j < rows and 0 <= i < cols and not grid[j, i]: grid[j, i] = idx; islets += 1
print('cells given to islands smaller than a cell', islets)
# The CEC file attaches the Pribilof Islands to the Ahklun and Kilbuck Mountains (Marine West Coast Forest). They are treeless,
# and RESOLVE maps them as Aleutian Islands tundra, so they are given the CEC's Aleutian region.
aleut = next(k2 for k2, t in enumerate(table) if t and t['c'] == '2.2.6'); prib = 0
for j in range(rows):
    lat = LAT_B - (j + 0.5) * STEP
    if not 56.3 < lat < 57.4: continue
    for i in range(cols):
        lon = LON_A + (i + 0.5) * STEP
        if -170.7 < lon < -169.2 and grid[j, i] and grid[j, i] != aleut: grid[j, i] = aleut; prib += 1
print('Pribilof cells moved to the Aleutian region', prib)
ncec = len(table) - 1
print('CEC regions', ncec, 'land cells', int((grid > 0).sum()), 'of', rows * cols)

# ---- RESOLVE: drawn in degrees at five times the grid, for the lands the CEC map does not reach
# Which of the game's fifteen land recipes stands in for each RESOLVE biome.
RECIPE = {1: 15, 2: 14, 3: 13, 7: 14, 9: 15, 10: 13, 11: 2, 13: 10, 14: 15, 5: 8, 4: 8, 8: 9, 12: 11, 6: 3}
def wanted(d, box):
    name, realm = d['ECO_NAME'], d['REALM']
    w, s, e, n = box
    if name.startswith('Kalaallit'): return True
    if name == 'Rock and Ice': return e > -60 and n > 59 and w < -10            # the Greenland ice; cells are tested again below
    if 'Hawai' in name: return True          # the main islands and the atolls north-west of them
    if name.startswith('Bermuda'): return True
    if name in ('Islas Revillagigedo dry forests', 'Clipperton Island shrub and grasslands', 'Cocos Island moist forests'): return True      # Pacific islands on the AOS checklist's map
    return realm == 'Neotropic' and n > 7 and s < 33 and e > -93 and w < -59
def south_america(lat, lon):
    return (lon > -77.4 and lat < 11.8) or (-73 <= lon <= -66 and lat < 13) or (lon > -80 and lat < 7.2) or (-66 < lon < -64 and lat < 12.3)      # the last two: Colombia's Pacific coast, and Venezuela's La Blanquilla
rr = shapefile.Reader(rsrc, encoding='latin-1')
rn = [f[0] for f in rr.fields[1:]]
SUB = 5
RW, RH = cols * SUB, rows * SUB
rimg = Image.new('I', (RW, RH), 0); rd = ImageDraw.Draw(rimg)
rtab = {}      # ECO_ID -> table index
picked = []
licence = collections.Counter()
for k, rec in enumerate(rr.iterRecords()):
    d = dict(zip(rn, rec))
    sh = rr.shape(k)
    if d['ECO_NAME'] == 'Aleutian Islands tundra' and sh.points:
        # The CEC file stops at the date line. The islands beyond it (Attu, Kiska, Amchitka) are drawn from RESOLVE,
        # moved 360 degrees west, and given the CEC region the rest of the chain has.
        picked.append((d['SHAPE_AREA'], next(k2 for k2, t in enumerate(table) if t and t['c'] == '2.2.6'), sh, True)); licence[d['LICENSE']] += 1
        continue
    if not sh.points or not wanted(d, sh.bbox): continue
    licence[d['LICENSE']] += 1
    b = int(d['BIOME_NUM'])
    recipe = 1 if d['ECO_NAME'] == 'Rock and Ice' else RECIPE.get(b)
    if recipe is None: print('no recipe for biome', b, d['BIOME_NAME'], d['ECO_NAME']); continue
    eid = int(d['ECO_ID']) if d['ECO_NAME'] != 'Rock and Ice' else 0
    if eid not in rtab:
        rtab[eid] = len(table)
        nm = 'Greenland ice' if d['ECO_NAME'] == 'Rock and Ice' else d['ECO_NAME'].strip()
        table.append({'c': f'R{eid}', 'n': nm, 'l2': d['BIOME_NAME'].strip(), 'l1': recipe, 'src': 'resolve'})
    picked.append((d['SHAPE_AREA'], rtab[eid], sh, False))
picked.sort(key=lambda t: -t[0])
for _, idx, sh, beyond in picked:
    pts, parts = sh.points, list(sh.parts) + [len(sh.points)]
    for a, b in zip(parts[:-1], parts[1:]):
        if beyond and min(x for x, y in pts[a:b]) < 0: continue          # this side of the date line is the CEC's
        ring = [((x - (360 if beyond else 0) - LON_A) / STEP * SUB, (LAT_B - y) / STEP * SUB) for x, y in pts[a:b]]
        if len(ring) >= 3: rd.polygon(ring, fill=idx)
        if ring and not beyond: rd.point(ring[0], fill=idx)          # an atoll smaller than a dot still gets its dot
ra = np.array(rimg)
ice = rtab.get(0)
added = 0; fringe = 0
cec = grid.copy()
for j in range(rows):
    lat = LAT_B - (j + 0.5) * STEP
    for i in range(cols):
        if cec[j, i]: continue
        lon = LON_A + (i + 0.5) * STEP
        if south_america(lat, lon): continue
        block = ra[j * SUB:(j + 1) * SUB, i * SUB:(i + 1) * SUB].ravel()
        vals = block[block > 0]
        if not len(vals): continue
        v = int(collections.Counter(vals.tolist()).most_common(1)[0][0])
        if v == ice and not (lon > -60 and lat > 59 and not (lon > -27 and lat < 67.5)): continue      # Greenland's ice, not Iceland's
        if v <= ncec: grid[j, i] = v; added += 1; continue          # the far Aleutians
        near = [int(cec[y, x]) for y in range(max(0, j - 1), min(rows, j + 2)) for x in range(max(0, i - 1), min(cols, i + 2)) if cec[y, x]]
        if near: grid[j, i] = collections.Counter(near).most_common(1)[0][0]; fringe += 1      # a coast or border cell beside CEC land takes that region
        else: grid[j, i] = v; added += 1
used = set(np.unique(grid).tolist())
print('RESOLVE regions drawn', len(rtab), 'of which on the grid', len([t for k, t in enumerate(table) if k > ncec and k in used]), '| cells added', added, '| coast and border cells given the neighbouring CEC region', fringe)
print('RESOLVE licence field', dict(licence))
print('land cells', int((grid > 0).sum()), 'of', rows * cols)
json.dump({'lonA': LON_A, 'latB': LAT_B, 'step': STEP, 'cols': cols, 'rows': rows, 'table': table, 'grid': grid.flatten().tolist()}, open(out, 'w'))
json.dump({'l1': n1, 'l2': n2}, open(os.path.join(os.path.dirname(out) or '.', 'eco_names.json'), 'w'))
def at(lat, lon):
    j, i = int((LAT_B - lat) / STEP), int((lon - LON_A) / STEP)
    t = table[grid[j, i]]
    return (t['c'], t['n'], t['l2'], t['l1']) if t else None
for name, lat, lon in [('Norfolk VA', 36.85, -76.29), ('Tucson', 32.22, -110.97), ('Merida', 20.97, -89.62), ('Guatemala City', 14.63, -90.51), ('Belize City', 17.5, -88.2), ('San Jose CR', 9.93, -84.08), ('Panama City', 8.98, -79.52),
                       ('Havana', 23.11, -82.37), ('Kingston', 18.0, -76.8), ('Santo Domingo', 18.47, -69.9), ('San Juan PR', 18.4, -66.06), ('Nassau', 25.05, -77.35), ('Bridgetown', 13.1, -59.6), ('Hamilton BM', 32.3, -64.78),
                       ('Honolulu', 21.31, -157.86), ('Hilo', 19.7, -155.09), ('Nuuk', 64.18, -51.72), ('Ittoqqortoormiit', 70.48, -21.97), ('Summit GL', 72.58, -38.46), ('Attu', 52.9, -187.1), ('Adak', 51.88, -176.65),
                       ('Bogota', 4.7, -74.07) if False else ('Cartagena CO', 10.4, -75.5), ('Port of Spain', 10.66, -61.5), ('Willemstad', 12.1, -68.93), ('Reykjavik', 64.15, -21.94), ('Anadyr', 64.73, -182.5)]:
    print(name, at(lat, lon))
