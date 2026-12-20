# Fetch, for every one-degree cell of North America that holds land, the list of bird species
# recorded there in June (GBIF occurrence search, facet on speciesKey).
# usage: python3 -I gbif_cells.py <eco.json> <out dir> [workers] [month, or 'all' for the whole year] [only cells that have a file in this dir with 30+ records]
import sys, json, os, time, threading, urllib.request, urllib.parse, urllib.error, concurrent.futures as cf
gate = threading.Lock(); PACE = float(os.environ.get('PACE', '0.35'))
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
BLOCK = int(os.environ.get('BLOCK', '1'))          # 2 = one list per block of two degrees by two
if BLOCK > 1: cells = sorted({(la // BLOCK * BLOCK, lo // BLOCK * BLOCK, 0) for la, lo, _ in cells}, reverse=True)
order = os.environ.get('ORDER')          # a folder of June lists: fetch the busiest blocks first
if order:
    have = lambda la, lo: os.path.exists(f"{order}/{la}_{lo}.json") and json.load(open(f"{order}/{la}_{lo}.json"))["n"] > 0
    cells = [c for c in cells if any(have(c[0] + j, c[1] + i) for j in range(BLOCK) for i in range(BLOCK))]          # a block nobody has birded in June is skipped
    def june(la, lo):
        try: return json.load(open(f'{order}/{la}_{lo}.json'))['n']
        except Exception: return 0
    cells.sort(key=lambda c: -sum(june(c[0] + j, c[1] + i) for j in range(BLOCK) for i in range(BLOCK)))
if only: cells = [c for c in cells if os.path.exists(f'{only}/{c[0]}_{c[1]}.json') and json.load(open(f'{only}/{c[0]}_{c[1]}.json'))['n'] >= 30]
if os.environ.get('REV'): cells.reverse()          # a second run can work from the other end
print('cells with land', len(cells), flush=True)
BASE = 'https://api.gbif.org/v1/occurrence/search?'
def fetch(c):
    lat, lon, land = c
    f = f'{outdir}/{lat}_{lon}.json'
    if os.path.exists(f): return 0
    glon = lon + 360 if lon < -180 else lon          # squares west of the date line are stored as east longitude less 360
    q = [('taxonKey', '212'), ('limit', '0'), ('decimalLatitude', f'{lat},{lat + BLOCK}'), ('decimalLongitude', f'{glon},{glon + BLOCK}')] + ([] if month == 'all' else [('month', month)]) + [
         ('basisOfRecord', 'HUMAN_OBSERVATION'), ('occurrenceStatus', 'PRESENT'), ('year', '2005,2026'),
         ('license', 'CC_BY_4_0'), ('license', 'CC0_1_0'), ('facet', 'speciesKey'), ('facetLimit', '2500')]
    # A square or block cut by the map's edge at the Panama-Colombia border holds Colombian ground too: ask for Panama's records only.
    if 6 <= lat < 11.8 and lon <= -77.4 < lon + BLOCK: q.append(('country', 'PA'))
    url = BASE + urllib.parse.urlencode(q)
    global pace
    attempt = 0; waits = 0
    while attempt < 5:
        try:
            with gate: time.sleep(pace)          # one request leaves at a time, `pace` seconds apart
            req = urllib.request.Request(url, headers={'User-Agent': 'dawn-chorus-data-build/1.0 (bird game; one request per cell)'})
            d = json.load(urllib.request.urlopen(req, timeout=180))
            counts = [[int(x['name']), x['count']] for x in d['facets'][0]['counts']] if d.get('facets') else []
            json.dump({'lat': lat, 'lon': lon, 'land': land, 'block': BLOCK, 'n': d['count'], 'sp': counts}, open(f + '.tmp', 'w'))
            os.replace(f + '.tmp', f)
            pace = max(PACE, pace * 0.97)
            return 1
        except urllib.error.HTTPError as e:
            if e.code == 429 and waits < 60:      # asked to slow down: slow down for everyone, wait, then try again
                waits += 1; pace = min(6.0, pace * 1.5)
                with gate: time.sleep(max(8.0, float(e.headers.get('Retry-After') or 8)))
                continue
            attempt += 1; time.sleep(3 + attempt * 6)
        except Exception as e:
            attempt += 1; time.sleep(3 + attempt * 6)
    print('FAILED', lat, lon, flush=True)
    return -1
pace = PACE
done = 0
with cf.ThreadPoolExecutor(workers) as ex:
    for k, r in enumerate(ex.map(fetch, cells)):
        done += r == 1
        if k % 50 == 0: print(k, 'of', len(cells), 'pace', round(pace, 2), time.strftime('%H:%M:%S'), flush=True)
print('fetched', done, flush=True)
