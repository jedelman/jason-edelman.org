# Which names does the eBird dataset in GBIF write its records under, and which of them can GBIF's taxonomy not place at
# species rank? Asks for every written name used on the map in June and in January of one recent year (two requests), then
# asks GBIF's name matcher about each name not already known (one request each, a second apart, cached).
# usage: python3 -I gbif_names_audit.py <raw dir> [year]
import sys, os, json, re, time, urllib.request, urllib.parse, urllib.error
raw = sys.argv[1]; year = sys.argv[2] if len(sys.argv) > 2 else '2024'
V = f'{raw}/verbatim'; os.makedirs(V, exist_ok=True)
EOD = '4fa7b334-ce0d-4e88-aaae-2e0c138d049e'
UA = {'User-Agent': 'dawn-chorus-data-build/1.0 (bird game; one request per cell)'}
norm = lambda s: re.sub(r'\s+', ' ', (s or '').strip()).lower()
def get(url):
    for attempt in range(10):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=300))
        except urllib.error.HTTPError as e: time.sleep(60 if e.code == 429 else 10)
        except Exception: time.sleep(10)
    return None
seen = {}
for month in ('6', '1'):
    for off in range(0, 6000, 1000):          # GBIF gives at most 1,000 facet values at a time
        f = f'{V}/_ebird_west_{year}_{month}' + (f'_{off}' if off else '') + '.json'
        if not os.path.exists(f):
            time.sleep(3)
            q = [('datasetKey', EOD), ('limit', '0'), ('decimalLatitude', '5,84'), ('decimalLongitude', '-180,-30'), ('year', year), ('month', month),
                 ('facet', 'verbatimScientificName'), ('facetLimit', '1000'), ('facetOffset', str(off))]
            d = get('https://api.gbif.org/v1/occurrence/search?' + urllib.parse.urlencode(q))
            if d is None: print('FAILED', month, off, flush=True); break
            json.dump(d, open(f, 'w'))
        d = json.load(open(f))
        rows = (d.get('facets') or [{}])[0].get('counts', [])
        print('month', month, 'from', off, 'records', d.get('count'), 'names', len(rows), flush=True)
        for x in rows: seen[norm(x['name'])] = seen.get(norm(x['name']), 0) + x['count']
        if len(rows) < 1000: break
names = json.load(open(f'{raw}/gbif_names.json')); match = json.load(open(f'{raw}/gbif_match.json'))
known = {norm(n['sci']) for n in names.values() if n and n.get('sci') and n.get('rank') == 'SPECIES'} | {norm(s) for s, v in match.items() if v and v.get('type') in ('EXACT', 'FUZZY')}
cache_f = f'{V}/name_match.json'; cache = json.load(open(cache_f)) if os.path.exists(cache_f) else {}
for s, v in match.items(): cache.setdefault(norm(s), v)
todo = [n for n in seen if n not in known and n not in cache and len(n.split()) == 2 and 'sp.' not in n and '/' not in n and ' x ' not in n and '×' not in n]
print('names to ask the matcher about', len(todo), flush=True)
for i, n in enumerate(todo):
    time.sleep(1.0)
    d = get('https://api.gbif.org/v1/species/match?' + urllib.parse.urlencode({'name': n[:1].upper() + n[1:], 'class': 'Aves', 'rank': 'SPECIES'}))
    if d is not None: cache[n] = {'key': d.get('speciesKey') or d.get('usageKey'), 'type': d.get('matchType'), 'status': d.get('status'), 'rank': d.get('rank')}
    if i % 50 == 49: json.dump(cache, open(cache_f, 'w')); print(i + 1, 'asked', flush=True)
json.dump(cache, open(cache_f, 'w'))
bad = sorted(((n, c) for n, c in seen.items() if n not in known and (cache.get(n) or {}).get('type') not in ('EXACT', 'FUZZY') and len(n.split()) == 2), key=lambda t: -t[1])
print('written names GBIF does not place at species rank:', len(bad))
print('; '.join(f'{n} {c}' for n, c in bad))
json.dump(bad, open(f'{V}/_unplaced_{year}.json', 'w'))
