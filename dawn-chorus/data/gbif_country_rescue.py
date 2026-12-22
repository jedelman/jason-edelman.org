# Where a country's bird list names a bird that is on no list of the game's squares in that country (country_check.py),
# ask GBIF for any record of it in that country: any year, any kind of record, licensed CC BY 4.0 or CC0.
# One request per bird and country, up to 300 records each. The country list only says where to look; what goes on
# the map is the GBIF records (universe.py puts each on its square as a visitor).
# usage: python3 -I gbif_country_rescue.py <raw dir> <out dir with country_check.json and birds.json> [seconds between requests]
import sys, os, json, time, urllib.request, urllib.parse, urllib.error
raw, out = sys.argv[1], sys.argv[2]
pace = float(sys.argv[3]) if len(sys.argv) > 3 else 2.5
dest = f'{raw}/country_rescue'; os.makedirs(dest, exist_ok=True)
birds = {b['name']: b for b in json.load(open(f'{out}/birds.json'))['birds']}
todo = [(name, cc) for name, ccs in json.load(open(f'{out}/country_check.json'))['onNoListThere'] for cc in ccs]
UA = {'User-Agent': 'dawn-chorus-data-build/1.0 (bird game; one request per species)'}
def get(url):
    for attempt in range(8):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120))
        except urllib.error.HTTPError as e: time.sleep(20 if e.code == 429 else 5)
        except Exception: time.sleep(5)
    return None
done = found = 0
for name, cc in todo:
    b = birds.get(name)
    f = f'{dest}/{cc}_{b["sci"].replace(" ", "_")}.json' if b else None
    if not b or os.path.exists(f): continue
    time.sleep(pace)
    q = [('taxonKey', str(b['key'])), ('limit', '300'), ('occurrenceStatus', 'PRESENT'), ('hasCoordinate', 'true'), ('hasGeospatialIssue', 'false'), ('license', 'CC_BY_4_0'), ('license', 'CC0_1_0')]
    q += [('country', 'US'), ('stateProvince', 'Hawaii')] if cc == 'HI' else [('country', cc)]
    d = get('https://api.gbif.org/v1/occurrence/search?' + urllib.parse.urlencode(q))
    if d is None: print('FAILED', name, cc, flush=True); continue
    recs = [[r.get('decimalLatitude'), r.get('decimalLongitude'), r.get('year'), r.get('basisOfRecord'), r.get('establishmentMeans'), r.get('datasetKey')] for r in d.get('results', [])]
    json.dump({'name': name, 'sci': b['sci'], 'key': b['key'], 'cc': cc, 'count': d.get('count'), 'records': recs}, open(f, 'w'))
    done += 1; found += bool(recs)
    if done % 20 == 0: print(done, 'asked,', found, 'with a record', time.strftime('%H:%M:%S'), flush=True)
print('asked', done, '| with a record in the country', found, flush=True)
