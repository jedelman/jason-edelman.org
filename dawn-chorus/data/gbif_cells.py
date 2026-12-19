# Fetch, for every one-degree cell of North America that holds land, the list of bird species
# recorded there in June (GBIF occurrence search, facet on speciesKey).
# usage: python3 -I gbif_cells.py <eco.json> <out dir> [workers] [month] [only cells that have a file in this dir with 30+ records]
import sys, json, os, time, urllib.request, urllib.parse, concurrent.futures as cf
eco, outdir = json.load(open(sys.argv[1])), sys.argv[2]
workers = int(sys.argv[3]) if len(sys.argv) > 3 else 4
month = sys.argv[4] if len(sys.argv) > 4 else '6'
only = sys.argv[5] if len(sys.argv) > 5 else None
os.makedirs(outdir, exist_ok=True)
cols, rows, step, lonA, latB, grid = eco['cols'], eco['rows'], eco['step'], eco['lonA'], eco['latB'], eco['grid']
n = int(round(1 / step))
cells = []
for J in range(rows // n):
    for I in range(cols // n):
        land = sum(1 for j in range(n) for i in range(n) if grid[(J * n + j) * cols + I * n + i] > 0)
        if land: cells.append((int(latB) - J - 1, int(lonA) + I, land))     # south-west corner
if only: cells = [c for c in cells if os.path.exists(f'{only}/{c[0]}_{c[1]}.json') and json.load(open(f'{only}/{c[0]}_{c[1]}.json'))['n'] >= 30]
print('cells with land', len(cells), flush=True)
BASE = 'https://api.gbif.org/v1/occurrence/search?'
def fetch(c):
    lat, lon, land = c
    f = f'{outdir}/{lat}_{lon}.json'
    if os.path.exists(f): return 0
    q = [('taxonKey', '212'), ('limit', '0'), ('decimalLatitude', f'{lat},{lat + 1}'), ('decimalLongitude', f'{lon},{lon + 1}'),
         ('month', month), ('basisOfRecord', 'HUMAN_OBSERVATION'), ('occurrenceStatus', 'PRESENT'), ('year', '2005,2026'),
         ('license', 'CC_BY_4_0'), ('license', 'CC0_1_0'), ('facet', 'speciesKey'), ('facetLimit', '900')]
    url = BASE + urllib.parse.urlencode(q)
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'dawn-chorus-data-build/1.0 (bird game; one request per cell)'})
            d = json.load(urllib.request.urlopen(req, timeout=90))
            counts = [[int(x['name']), x['count']] for x in d['facets'][0]['counts']] if d.get('facets') else []
            json.dump({'lat': lat, 'lon': lon, 'land': land, 'n': d['count'], 'sp': counts}, open(f + '.tmp', 'w'))
            os.replace(f + '.tmp', f)
            return 1
        except Exception as e:
            time.sleep(3 + attempt * 6)
    print('FAILED', lat, lon, flush=True)
    return -1
done = 0
with cf.ThreadPoolExecutor(workers) as ex:
    for k, r in enumerate(ex.map(fetch, cells)):
        done += r == 1
        if k % 200 == 0: print(k, 'of', len(cells), flush=True)
print('fetched', done, flush=True)
