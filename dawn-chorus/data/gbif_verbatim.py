# Count the records of birds whose names GBIF's taxonomy could not place at species rank (see gbif_unmatched.py).
# They are found by the name as the record gives it, so they need requests of their own:
#   1. by band of two degrees of latitude, then of longitude, to see roughly where each name occurs;
#   2. by block of two degrees, whole year, where a band of each kind has the name;
#   3. by the same blocks again for June and for January, where the year had any.
# One request at a time, a second or more apart. Every answer is saved, so a rerun picks up where it stopped.
# usage: python3 -I gbif_verbatim.py <raw dir>       (reads <raw>/verbatim/names.json and the June lists in <raw>/cells)
import sys, os, json, time, urllib.request, urllib.parse, urllib.error
raw = sys.argv[1]; V = f'{raw}/verbatim'
names = json.load(open(f'{V}/names.json'))
PACE = float(os.environ.get('PACE', '1.5')); pace = PACE
UA = {'User-Agent': 'dawn-chorus-data-build/1.0 (bird game; one request per cell)'}
cap = lambda n: n[:1].upper() + n[1:]
# eBird's copy at GBIF, where these names come from: its records were checked to carry no species key under them.
# Other datasets are left out, so that a record some other dataset did get placed is not counted twice.
EBIRD = '4fa7b334-ce0d-4e88-aaae-2e0c138d049e'
def ask(lat0, lat1, lon0, lon1, month):
    global pace
    glon0, glon1 = (lon0 + 360, lon1 + 360) if lon0 < -180 else (lon0, lon1)          # west of the date line is stored as east longitude less 360
    q = [('taxonKey', '212'), ('limit', '0'), ('decimalLatitude', f'{lat0},{lat1}'), ('decimalLongitude', f'{glon0},{glon1}')] + ([] if month == 'all' else [('month', month)]) + [
         ('basisOfRecord', 'HUMAN_OBSERVATION'), ('occurrenceStatus', 'PRESENT'), ('year', '2005,2026'), ('license', 'CC_BY_4_0'), ('license', 'CC0_1_0'),
         ('datasetKey', EBIRD), ('facet', 'verbatimScientificName'), ('facetLimit', '200')] + [('verbatimScientificName', cap(n)) for n in names]
    if 6 <= lat0 < 11.8 and lon0 <= -77.4 < lon1 and lon1 - lon0 <= 2: q.append(('country', 'PA'))          # the Panama border squares: Panama's records only
    url = 'https://api.gbif.org/v1/occurrence/search?' + urllib.parse.urlencode(q)
    for attempt in range(12):
        time.sleep(pace)
        try:
            d = json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=240))
            pace = max(PACE, pace * 0.97)
            return {'n': d['count'], 'sp': [[x['name'], x['count']] for x in d['facets'][0]['counts']] if d.get('facets') else []}
        except urllib.error.HTTPError as e:
            if e.code == 429: pace = min(6.0, pace * 1.5); time.sleep(max(8, int(e.headers.get('Retry-After') or 0)))
            else: time.sleep(5)
        except Exception: time.sleep(5)
    return None
def saved(sub, tag, fn):
    os.makedirs(f'{V}/{sub}', exist_ok=True)
    f = f'{V}/{sub}/{tag}.json'
    if os.path.exists(f): return json.load(open(f))
    d = fn()
    if d is None: print('FAILED', sub, tag, flush=True); return {'n': 0, 'sp': [], 'failed': True}
    json.dump(d, open(f, 'w')); return d
june = {}
for fn in os.listdir(f'{raw}/cells'):
    if fn.endswith('.json'):
        la, lo = fn[:-5].split('_'); june[(int(la), int(lo))] = json.load(open(f'{raw}/cells/{fn}'))['n']
# 1. bands
lat_has, lon_has = {}, {}
for lat in range(4, 84, 2):
    for n, c in saved('bands', f'lat_{lat}', lambda: ask(lat, lat + 2, -180, -10, 'all'))['sp']: lat_has.setdefault(n, set()).add(lat)
print('latitude bands done', {n: len(s) for n, s in lat_has.items()}, flush=True)
for lon in range(-180, -10, 2):
    for n, c in saved('bands', f'lon_{lon}', lambda: ask(5, 84, lon, lon + 2, 'all'))['sp']: lon_has.setdefault(n, set()).add(lon)
print('longitude bands done', {n: len(s) for n, s in lon_has.items()}, flush=True)
blocks = {(la, lo) for n in lat_has for la in lat_has[n] for lo in lon_has.get(n, ())}
blocks |= {(la, lo) for la in (50, 52, 54) for lo in range(-190, -180, 2)}          # the far Aleutians, not covered by the bands
blocks = sorted(b for b in blocks if any(june.get((b[0] + j, b[1] + i), 0) > 0 for j in (0, 1) for i in (0, 1)))
print('blocks to ask', len(blocks), flush=True)
# 2. blocks, whole year
hit = []
for k, (la, lo) in enumerate(blocks):
    d = saved('all2', f'{la}_{lo}', lambda: ask(la, la + 2, lo, lo + 2, 'all'))
    if not os.path.exists(f'{V}/all2/{la}_{lo}.json'): continue
    json.dump({'lat': la, 'lon': lo, **{k2: v for k2, v in d.items() if k2 in ('n', 'sp')}}, open(f'{V}/all2/{la}_{lo}.json', 'w'))
    if d['sp']: hit.append((la, lo))
    if k % 25 == 0: print('block', k, 'of', len(blocks), 'pace', round(pace, 2), time.strftime('%H:%M:%S'), flush=True)
print('blocks with a record', len(hit), flush=True)
# 3. the same blocks, June and then January. (By square would be finer and take three times the requests; a block's count is
# shared among its squares in proportion to their records, which universe.py does.)
for sub, month in (('06b', '6'), ('01b', '1')):
    for k, (la, lo) in enumerate(hit):
        d = saved(sub, f'{la}_{lo}', lambda: ask(la, la + 2, lo, lo + 2, month))
        if os.path.exists(f'{V}/{sub}/{la}_{lo}.json'): json.dump({'lat': la, 'lon': lo, **{k2: v for k2, v in d.items() if k2 in ('n', 'sp')}}, open(f'{V}/{sub}/{la}_{lo}.json', 'w'))
        if k % 25 == 0: print(sub, k, 'of', len(hit), 'pace', round(pace, 2), time.strftime('%H:%M:%S'), flush=True)
print('done', flush=True)
