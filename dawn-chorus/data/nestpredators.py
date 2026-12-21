# Who robs nests, and where each of them lives.
# usage: python3 -I nestpredators.py <raw dir> <data dir> [--fetch]
#
# Counts: raw/degregorio/appendix-b.docx, Appendix B of DeGregorio, B. A., Chiavacci, S. J., Benson, T. J., Sperry, J. H.
# and Weatherhead, P. J. 2016. Nest predators of North American birds: continental patterns and implications.
# BioScience 66:655-665 (doi:10.1093/biosci/biw071), supplementary data: the predation events recorded on camera at more
# than 4,000 nests in 53 North American studies, by predator species and guild. The counts are continental: the
# appendix does not break them down by study, so how the mix changes from place to place is not in it.
#
# Where each lives: GBIF occurrence records, one map tile per species (api.gbif.org/v2/map/occurrence/density, zoom 1,
# the tile over the northern half of the western hemisphere, about a third of a degree to a pixel), turned into a
# two-degree grid. A cell counts only where at least three of its pixels hold records: single records far from the rest
# (a garter snake in Hawaii, a bear at Utqiagvik) are strays, captives or wrongly placed. The grid is not widened, or
# Florida's snakes would reach Havana. Raw tiles go in raw/gbif-maps/ (with --fetch).
#
# Two names in the appendix are not North American as written: "Red squirrel, Sciurus vulgaris" is the Eurasian red
# squirrel, so the American red squirrel (Tamiasciurus hudsonicus) is used; "Ursus americana" is Ursus americanus.
import sys, os, re, html, json, zipfile, time, urllib.request, urllib.parse
raw, dest = sys.argv[1], sys.argv[2]
FETCH = '--fetch' in sys.argv
UA = {'User-Agent': 'dawn-chorus-data-build/1.0 (bird game; one request per species)'}
x = zipfile.ZipFile(f'{raw}/degregorio/appendix-b.docx').read('word/document.xml').decode('utf-8')
rows = [[html.unescape(re.sub(r'<[^>]+>', '', c)).strip() for c in re.findall(r'<w:tc>.*?</w:tc>', tr, re.S)] for tr in re.findall(r'<w:tr[ >].*?</w:tr>', x, re.S)]
FIX = {'Sciurus vulgaris': ('American red squirrel', 'Tamiasciurus hudsonicus'), 'Ursus americana': (None, 'Ursus americanus')}
guilds, cur = {}, None
for r in rows:
    if len(r) < 3 or not r[2].isdigit(): continue
    name, sci, n = r[0], r[1], int(r[2])
    if 'Nest Predators' in name:
        cur = name.replace(' Nest Predators', '').replace('Avian Nest Predators (Non-raptor)', 'Other birds')
        cur = {'Avian (Non-raptor)': 'Other birds'}.get(cur, cur)
        guilds[cur] = {'total': n, 'species': []}
        continue
    if sci in FIX: name, sci = FIX[sci][0] or name, FIX[sci][1]
    guilds[cur]['species'].append([name, sci, n])
total = sum(g['total'] for g in guilds.values())
print('events', total, {k: v['total'] for k, v in guilds.items()})

# the game's own predators are left to the game: cats (the town's), birds (the pairs on the map), raptors (they hunt)
MAPPED = ('Snake', 'Mesopredator', 'Rodent', 'Arthropod', 'Miscellaneous Mammalian')
LON0, LON1, LAT0, LAT1, STEP = -180, -10, 0, 86, 2
MIN_PX = int(os.environ.get('MIN_PX', 3)); WIDEN = int(os.environ.get('WIDEN', 0))
def tile_presence(key):
    p = f'{raw}/gbif-maps/{key}.png'
    if not os.path.exists(p):
        if not FETCH: return None
        os.makedirs(os.path.dirname(p), exist_ok=True)
        u = f'https://api.gbif.org/v2/map/occurrence/density/1/0/0@1x.png?taxonKey={key}&style=classic.point'
        open(p, 'wb').write(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read()); time.sleep(1)
    from PIL import Image
    import math
    im = Image.open(p).convert('RGBA'); W = im.size[0]; px = im.load()
    grid = {}
    for yy in range(W):
        lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (yy + 0.5) / (2 * W)))))
        if lat < LAT0 or lat >= LAT1: continue
        for xx in range(W):
            if px[xx, yy][3] > 0:
                lon = -180 + (xx + 0.5) / W * 180
                if LON0 <= lon < LON1:
                    c = (int(math.floor(lat / STEP)) * STEP, int(math.floor(lon / STEP)) * STEP); grid[c] = grid.get(c, 0) + 1
    wide = set()
    for (la, lo), n in grid.items():
        if n < MIN_PX: continue
        for a in range(-WIDEN, WIDEN + 1):
            for b in range(-WIDEN, WIDEN + 1): wide.add((la + a * STEP, lo + b * STEP))
    return wide
def gbif_key(sci):
    u = 'https://api.gbif.org/v1/species/match?' + urllib.parse.urlencode({'name': sci, 'kingdom': 'Animalia'})
    cache = f'{raw}/gbif-maps/keys.json'
    keys = json.load(open(cache)) if os.path.exists(cache) else {}
    if sci not in keys:
        if not FETCH: return None
        d = json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60)); time.sleep(1)
        keys[sci] = d.get('usageKey') if d.get('matchType') in ('EXACT', 'FUZZY') and d.get('rank') == 'SPECIES' else None
        os.makedirs(os.path.dirname(cache), exist_ok=True); json.dump(keys, open(cache, 'w'), indent=0)
    return keys[sci]
COLS = (LON1 - LON0) // STEP
def pack(cells):
    bits = bytearray(((LAT1 - LAT0) // STEP * COLS + 7) // 8)
    for la, lo in cells:
        if LAT0 <= la < LAT1 and LON0 <= lo < LON1:
            i = (la - LAT0) // STEP * COLS + (lo - LON0) // STEP; bits[i >> 3] |= 1 << (i & 7)
    import base64
    return base64.b64encode(bytes(bits)).decode()
out = {'about': 'Nest predators recorded on camera at North American nests, from DeGregorio et al. 2016 (BioScience 66:655, '
       'Appendix B): events by guild and named species. Where each named species lives: a presence grid from GBIF '
       f'occurrence maps, {STEP}-degree cells, rows from {LAT0} to {LAT1} N, columns from {LON0} to {LON1} E, packed as bits, base64. Built by '
       'data/nestpredators.py.', 'events': total, 'grid': [LAT0, LAT1, LON0, LON1, STEP],
       'guilds': {k: v['total'] for k, v in guilds.items()}, 'species': []}
for g in MAPPED:
    for name, sci, n in guilds[g]['species']:
        if not sci or ' sp' in sci or n < 1: continue
        k = gbif_key(sci)
        cells = tile_presence(k) if k else None
        if cells is None: print('  no map', sci); continue
        out['species'].append([name[0].upper() + name[1:], sci, g, n, len(cells), pack(cells)])
        print(f'  {g:24s} {sci:30s} {n:4d} cells {len(cells)}')
# the birds: matched at play time against the pairs on the map
out['birds'] = {r[1]: r[2] for g in ('Corvid', 'Other birds') for r in guilds[g]['species'] if ' ' in r[1] and 'sp' not in r[1].split()[1:2]}
json.dump(out, open(os.path.join(dest, 'nestpredators.json'), 'w'))
print('species mapped', len(out['species']))
