# How many birds are seen together: the individualCount on up to 120 eBird checklist records (GBIF dataset 4fa7b334, CC BY 4.0)
# per species and month (January winter, June nesting, September passage), 2015-2024. One request at a time, a second apart.
#   python3 -I ebird_counts.py out/birds.json raw/counts [pace] [first.json: scientific names to fetch first]
import sys, json, os, time, urllib.request, urllib.parse, statistics
src, out = sys.argv[1], sys.argv[2]; pace = float(sys.argv[3]) if len(sys.argv) > 3 else 1.2
os.makedirs(out, exist_ok=True)
birds = json.load(open(src))['birds']
first = set(json.load(open(sys.argv[4]))) if len(sys.argv) > 4 else set()     # these first (the classic birds)
birds.sort(key=lambda b: b['sci'] not in first)
LIMIT = int(os.environ.get('LIMIT', '120'))
UA = 'dawn-chorus-data-build/1.0 (bird game; one request per species)'
def get(q):
    url = 'https://api.gbif.org/v1/occurrence/search?' + urllib.parse.urlencode(q)
    for tries in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=90) as r: return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 429: time.sleep(30 * (tries + 1)); continue
            if e.code >= 500: time.sleep(10 * (tries + 1)); continue
            raise
        except Exception: time.sleep(10 * (tries + 1))
    return None
done = 0
for b in birds:
    f = f"{out}/{b['key']}.json"
    if os.path.exists(f): continue
    res = {'key': b['key'], 'sci': b['sci'], 'name': b['name']}
    for m in (1, 6, 9):
        d = get({'taxonKey': b['key'], 'datasetKey': '4fa7b334-ce0d-4e88-aaae-2e0c138d049e', 'month': m, 'year': '2015,2024', 'limit': LIMIT})
        time.sleep(pace)
        if d is None: res[str(m)] = None; continue
        c = [r.get('individualCount') for r in d.get('results', [])]
        res[str(m)] = {'records': d.get('count', 0), 'counts': [x for x in c if isinstance(x, int) and x > 0]}
    json.dump(res, open(f, 'w')); done += 1
    if done % 50 == 0: print(done, flush=True)
print('done', done, flush=True)
